# سجل تغييرات الـ backend — R388

الفرع: `backend/r388-excellence` · الأساس: `8154f081` (main) · الفرع الاحتياطي:
`backup/pre-r388-2026-12-02`.

| الالتزام | النوع | ماذا |
|---|---|---|
| `bbe4d2af` | chore | ترقية `cross-spawn` إلى 7.1.2 في القفل — إغلاق GHSA-ghv9-86vm-4v8m؛ `npm audit --omit=dev` = 0 |
| `1fb385b4` | feat | `requestContext`: `X-Request-Id` على كل استجابة، `Cache-Control: no-store` للـ API، سجل وصول واحد بلا query/IP/بريد |
| `9a96153e` | feat | تقليم يومي لصفوف `IdempotencyRecord` المنتهية (دفعات 5k، سقف 200 دفعة/يوم) |
| `79087551` | feat | تقليم يومي لرموز الاستعادة/التحقق المنتهية والجلسات المبطلة >30 يوماً + ترحيل فهارس `0010` |
| `40025d72` | fix | إزالة `localhost` من أصل CORS الافتراضي في الإنتاج (التطوير والإعداد الصريح كما هما) |
| (r388) | fix | سجل كتم البريد في webhook وسجل إسقاط البريد (`none`) يستخدمان `emailLogRef` بدل العنوان الخام |
| (r388) | feat | كشف `X-Request-Id` لعميل CORS المسموح عبر `Access-Control-Expose-Headers` |
| (هذا الالتزام) | docs | `docs/backend/*`: الخريطة، المعمارية، العقود، الأمن، الأداء، التشغيل، الناقص، النهائي |

## الاختبارات المضافة

- `tests/http/request-context.test.ts` (8): الترويسة، القيم غير الآمنة، no-store، السجل، كشفها عبر CORS.
- `tests/modules/scheduler-idempotency.test.ts` (6): التقليم والدفعات والسقف ودورة المؤقّت.
- `tests/modules/scheduler-auth-retention.test.ts` (4): الحدود الزمنية والجلسات المبطلة.
- `tests/modules/env-cors.test.ts` (4): افتراضيات CORS لكل بيئة.
- `tests/modules/webhook-log-privacy.test.ts` (1): لا عنوان بريد خام في سجل الكتم.

## قاعدة البيانات

- `prisma/migrations/0010_r388_retention_indexes/migration.sql` — فهارس إضافية فقط
  (`PasswordResetToken.expiresAt`, `EmailVerifyToken.expiresAt`, `UserSession.revokedAt`).
  لا حذف أعمدة/جداول، لا تغيير بيانات. لم تُطبَّق على أي قاعدة إنتاج.

---

## R389 — مسار مزدوج كان يحجب الحرّاس + حارس idempotency

### العَرَض

`live.routes.ts` و`teacher-profile.routes.ts` كانا يسجّلان معاً
`GET/POST /live/sessions` و`POST /live/sessions/:id/lifecycle`. `app.ts` يركّب الأول،
فالنسخة **المُخدَّمة** كانت بلا تثبيت مؤسسة، وبلا حارس تاريخ، وبلا شرط سباق، بمخططات
غير `.strict()` و`.url()` يقبل `javascript:` — والنسخة المحصّنة كود ميت. مولّد OpenAPI
كان يطبع تحذيرات التكرار الثلاثة ولم يقرأها أحد.

### ما نُفِّذ

- آلة حالة الحصص في مكان واحد: `modules/live/core.ts`
  (`LIVE_SESSION_TRANSITIONS` **مشتقّة** من `canTransition`، فلا نسختان تتباعدان).
  حُذفت النسخة المكرّرة (191 سطراً) من `teacher-profile.routes.ts` مع تنظيف استيراداتها.
- المسار الوحيد استعاد الحرّاس: `assertOfferingInCallerInstitution(…, 'write')` على الإنشاء
  ودورة الحياة، حارس «لا موعد في الماضي» (سماحية 5 دقائق)، ادّعاء شرطي
  (`updateMany where status`) يجعل إجراءً متزامناً يخسر بـ409 بدل قلب مزدوج، `.strict()`،
  وروابط `https://` فقط لـ`joinUrl`/`recordingUrl`.
- `tests/contract/route-uniqueness.test.ts`: يمشي شجرة Express الفعلية ويُفشل عند أي
  `METHOD /path` مسجَّل مرتين؛ ثبت أن لا مسار آخر مكرّر (391 عملية على 318 مساراً).
- قائمة الحصص: كانت استعلاماً واحداً (`take: 100, orderBy scheduledAt desc`) يمكن أن يُخفي حصة
  **مباشرة** خلف 100 حصة مجدولة أحدث. صارت دفعتين متوازيتين (LIVE بلا سقف ترتيبي، ثم نافذة
  أحدث 100 لغير المباشر) و`mergeLiveFirst` يدمج المباشر أولاً ويزيل تكرار السباق.
- idempotency: حارس in-flight لكل (مستخدم، مسار، تجزئة مفتاح) — طلب مطابق أثناء التنفيذ
  يُرَدّ 409 `IDEMPOTENCY_IN_PROGRESS` + `Retry-After: 1` بدل تنفيذ الأثر الجانبي مرتين.
  يُحرَّر الحارس عند `finish`/`close`، فلا قفل دائم. (ذاكرة العملية — التوسّع الأفقي في NOT-DONE.)

### الاختبارات المضافة

- `tests/contract/route-uniqueness.test.ts` (3): لا تكرار، عقد الحصص لمورّد واحد، جدول غير فارغ.
- `tests/modules/idempotency-in-flight.test.ts` (5): سباق مزدوج، تحرير الحارس، مفاتيح مختلفة،
  مفتاح طويل، ومرور بلا هوية.
- `tests/modules/live-core.test.ts` (+3): تطابق آلة الحالتين على مصفوفة 4×3، الصفوف الطرفية،
  ورسالة 409 العربية.
- `tests/modules/visibility-logic.test.ts`: نفس التوكيدات، مصدر الاستيراد صار الوحدة النقية.

### الأثر على العقد (إضافي فقط)

`additionalProperties: false` على مخططَي الحصة، رفض `javascript:`/`data:`/`http:` في
روابط الحصة، و`x-generator.warnings: []`. لا حذف ولا إعادة تسمية لأي مسار أو حقل.

### الماسحات على رأس R389

`semgrep` (secrets + owasp-top-ten) على `backend/src`: 0. `gitleaks`: 7 إيجابيات كاذبة
موثّقة بالملف:السطر في `SECURITY-FINDINGS.md`. `npm audit --omit=dev`: 0.
`osv-scanner` على القفل: 20 ثغرة في 7 حزم — **كلها `dev`** (`vitest`/`vite`/`tinypool`/
`esbuild`/`@vitest/mocker`/`fast-xml-parser`/`dicer`)، لا شيء في زمن التشغيل.
