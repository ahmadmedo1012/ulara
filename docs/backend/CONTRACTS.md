# عقود الـ API — R388

المرجع الكامل: `docs/api/openapi.json` (391 عملية / 318 مساراً، يُولَّد offline بـ
`npm run api:openapi`). `tests/contract/` يثبّت الشكل **إضافياً فقط**: أي حقل جديد يمر،
وأي حقل محذوف/معاد تسميته يفشل. القاعدة في هذا الفرع: **إضافي فقط**.

## ما أُضيف في R388 (لا كسر للخلف)

| التغيير | الشكل | الأثر على العميل |
|---|---|---|
| ترويسة correlation | `X-Request-Id: <8..128 [A-Za-z0-9._:-]>` على **كل** استجابة | اختياري؛ يمكن للعميل إرسال قيمته لتتبّع أفضل. القيم غير الآمنة تُستبدل بـ UUID، والترويسة مكشوفة لعميل CORS المسموح (`Access-Control-Expose-Headers`) |
| منع التخزين المؤقت | `Cache-Control: no-store` على كل `/api/*` لم تحدّد معالجاً آخر | لا يعتمد أي عميل على تخزين وسيط لاستجابات API |
| أصل CORS الافتراضي | في الإنتاج: `https://ulara.vercel.app` فقط (لا `localhost`) | إن كنت تشغّل أصلاً خارجياً صريحاً فعرّفه في `CORS_ORIGINS` |
| فهارس قاعدة بيانات | `expiresAt` لرموز الاستعادة/التحقق و`revokedAt` للجلسات | لا تغيير في الشكل؛ ترحيل إضافي فقط |

لا تغيير في: مسارات `/api/v1/*`، أسماء الحقول، رموز الأخطاء، صيغة المغلّف، ترقيم الصفحات،
أو سلوك المصادقة. لذلك **لا يلزم أي تعديل في `frontend/**` أو `apps/mobile/**`**.

## المغلّف

```jsonc
// نجاح
{ "data": { /* … */ }, "meta": { "page": 1, "limit": 20, "total": 42, "totalPages": 3 } }

// خطأ
{ "error": { "code": "VALIDATION_ERROR", "message": "…", "details": { /* داخلي */ } } }
```

- رموز الحالة الصحيحة: 200/201، 400 تحقق، 401 جلسة، 403 صلاحية، 404 غير موجود،
  409 تعارض، 413 حجم، 429 حد معدل، 503 قاعدة بيانات/خدمة.
- `ERROR_CODES` في `src/lib/errors.ts` هي المصدر.

## المصادقة

- `Authorization: Bearer <accessToken>` (JWT HS256، يحمل `sub`, `role`, `inst`, `type`).
- التجديد عبر كوكي `ulara_refresh` فقط: `httpOnly`, `secure` في الإنتاج، `SameSite=strict`،
  `Path=/api/v1/auth`، والعمر = `JWT_REFRESH_TTL`.
- `TOKEN_EXPIRED` تعني «جدّد»، وأي خطأ آخر يعني «أعد تسجيل الدخول».

## نقاط الفحص (عامة، بلا مصادقة)

| المسار | الوعد |
|---|---|
| `GET /api/v1/ping` | 200 دائماً، صفر عمل على قاعدة البيانات (فحص حياة) |
| `GET /api/v1/status` | حالة القاعدة + أوضاع التشغيل + إصدارات التطبيق |
| `GET /api/v1/health` | فحص قاعدة بيانات بسقف 5 ثوانٍ وحد 30/دقيقة/IP؛ 503 عند الفشل |

## idempotency

`Idempotency-Key: <≤128>` على POSTs الحساسة (إعلانات، استيراد، دعوات، رفع الحوكمة).
أول طلب ينفّذ ويُخزّن الرد 24 ساعة؛ الإعادة تُرجع الرد نفسه مع `Idempotency-Replayed: true`.
بدون الترويسة لا يتغيّر السلوك. القيد المعروف (تزامن الطلبات المتطابقة) في `NOT-DONE.md`.

## الترقيم

`page` (≥1، افتراضي 1)، `limit` (1..100، افتراضي 20)، و`meta.total/totalPages` من
`src/lib/pagination.ts`. المسارات التي تعيد قوائم كبيرة يجب أن تستخدمه.

## AI

`POST /api/v1/ai/chat` يعيد `{ data: { conversationId, reply, engine, model, degraded?, notice?, citations } }`.
`engine/model` يصفان ما أجاب فعلاً (لا الاسم المُهيَّأ)، وعند نفاد الحصة يأتي رد محلي
موسوم مع `degraded: true` و`notice` عربي. القياس (زمن/رموز/نجاح) في `AiTelemetry`.

## R389 — الحصص المباشرة: مسار واحد وعقد مشدَّد

كان `/live/sessions` مسجّلاً في راوترين؛ العقد **الفعلي** (المُخدَّم) هو عقد
`live.routes.ts`، وهذا ما تثبته الآن بوابات صريحة:

- `GET /api/v1/live/sessions` — قائمة المُتصل (طالب: تسجيلاته النشطة، أستاذ: مقرراته،
  تجاوز `CURRICULUM_EDIT_ANY`: الكل). الترتيب: **الحصص المباشرة أولاً** ثم أحدث 100 لغير
  المباشر؛ الحصة الجارية لا تُستقطع أبداً بسقف النافذة.
- `POST /api/v1/live/sessions` — جسم `.strict()`: `offeringId, title, description?,
  topic?, scheduledAt, joinUrl?`. `joinUrl` **https فقط**. 201.
  - 400 `VALIDATION_ERROR` لأي حقل زائد أو رابط غير https.
  - 403 لدور غير مؤهل أو مقرر مؤسسة أخرى (ADMIN/QUALITY)، 400 لموعد أقدم من 5 دقائق.
- `POST /api/v1/live/sessions/:id/lifecycle` — `.strict()`: `action ∈ {START, END, CANCEL}`،
  و`recordingUrl?` (https فقط، يُرفق على حصة `ENDED` فقط). 409 عند انتقال غير مسموح
  أو خسارة سباق (`updateMany where status`).
- `POST /api/v1/live/sessions/:id/join` — نافذة من 10 دقائق قبل البدء حتى `ENDED`،
  تسجيل حضور idempotent.

`x-generator.warnings` في `docs/api/openapi.json` صار `[]` (اختفت تحذيرات التكرار الثلاثة)،
ولا حُذف أو أُعيد تسمية أي مسار/حقل.
