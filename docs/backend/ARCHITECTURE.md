# معمارية الـ backend — R388

## الطبقات الفعلية

```
HTTP (Express)
  routes/*.routes.ts        ← المسار + التحقق + الاستدعاء
  http/middleware/*         ← مصادقة، سياق مؤسسة، صلاحيات، حد معدل، idempotency
      ↓
modules/<domain>/*          ← منطق نطاق نقي أو شبه نقي (auth, invites, notifications…)
lib/*                      ← أدوات مشتركة (jwt, password, permissions, storage…)
      ↓
db.ts → PrismaClient       ← PostgreSQL
```

الاتجاه واحد: الطبقات العليا تعرف الدنيا، والعكس ممنوع. الاستثناءات التاريخية موثّقة في
`MAP.md` (معالجات سميكة داخل المسارات) وتُصلَح تدريجياً عند لمس الملف.

## التهيئة (fail-fast)

- `src/env.ts` هو المصدر الوحيد للمتغيرات. مخطط zod يتحقق من:
  `DATABASE_URL`, `JWT_ACCESS_SECRET`/`JWT_REFRESH_SECRET` (≥32)، TTLs، CORS، التخزين،
  البريد، AI، الدفع/الإشعارات، وإصدارات التطبيق.
- التوليفات الناقصة تفشل عند الإقلاع برسالة تسمّي المتغيرات الناقصة
  (`STORAGE_DRIVER=s3`, `AI_PROVIDER=openai`, `MAIL_PROVIDER≠none`). لا انحدار صامت.
- في `NODE_ENV=test` تُستبدل الأسرار بقيم حتمية حتى تعمل اختبارات الوحدة بلا قاعدة.

## ترتيب الـ middleware (app.ts)

1. `requestContext` (r388) — correlation id + `Cache-Control: no-store` للـ API + سجل وصول.
2. `helmet` (CSP مُثبَّت بالـ hash، إطارات، …) ثم `cors` بقائمة أصول صريحة.
3. `compression` ثم `express.json` (سقف 1MB، مع حفظ raw للـ webhooks فقط) و`urlencoded`.
4. `cookieParser`.
5. `/api/v1/health` بحد معدل مستقل.
6. `globalRateLimiter` على `/api/v1`.
7. المسارات العامة (status/webhooks/jobs) ثم routers المصادقة والنطاق بالترتيب الموثّق
   في `app.ts` (تعليقات الترتيب جزء من العقد — لا تُعاد ترتيبها بلا فحص تعارض).
8. 404 موحّد لأي `/api/*` غير مطابق ثم `errorHandler` أخيراً.

## قاعدة المسار الواحد (r389)

كل `METHOD /api/v1/…` يُسجَّل مرة واحدة فقط. `tests/contract/route-uniqueness.test.ts`
يمشي شجرة Express الفعلية (نفس تقنية مولّد OpenAPI) ويُفشل عند أي تكرار.

السبب حادث حقيقي: `/live/sessions` كان مسجّلاً في `live.routes.ts` **و**
`teacher-profile.routes.ts`. الراوي الأول يفوز، فالمسار **المُخدَّم** كان بلا تثبيت مؤسسة
وبلا حارس تاريخ وبلا ادّعاء شرطي، والنسخة المحصّنة كانت كوداً ميتاً. الآن:

- آلة حالة الحصص في `modules/live/core.ts` وحدها (`LIVE_SESSION_TRANSITIONS` مشتقّة
  من `canTransition`، فلا نسختان تتباعدان).
- مخططات الحصص `.strict()`، وروابط الحصة/التسجيل `https://` فقط.
- ثانوية الحصة تُحدَّث بـ`updateMany({ where: { id, status: from } })` — خسارة السباق 409.

## مغلّف الاستجابة والخطأ

- النجاح: `{ data, meta? }`.
- الخطأ: `{ error: { code, message, details? } }` — الرسائل الموجّهة للمستخدم عربية،
  والتفاصيل الإنجليزية تبقى في `details` (واجهة داخلية).
- خرائط Prisma: `P2002→409`, `P2025→404`, `P2003→400`, `P2024/P1008→503`.
- رفض body-parser (`entity.parse.failed` / `too.large`) يُترجم إلى 400/413 بمغلّفنا،
  ولا يُنتج 500 ولا صفوف تنبيه كاذبة.
- 5xx فقط تُسجّل `OperationalAlert` (مُخفَّضة التكرار)؛ أخطاء العميل لا تلوّث لوحة التنبيهات.

## المراقبة والسجلات (r388)

كل طلب يحمل `X-Request-Id` (يُعاد استخدام الوارد الآمن فقط) ويُسجّل سطر واحد عند الانتهاء:

```json
{ "level": 30, "service": "ulara", "requestId": "…", "method": "GET",
  "path": "/api/v1/ping", "status": 200, "durationMs": 0.4,
  "userId": "…", "msg": "http_request" }
```

- لا query string، ولا IP، ولا بريد، ولا رموز، ولا كوكيز في السجل.
- `path` يُنقّى من محارف التحكم ويُسقَّف عند 200 محرف.
- مسارات الفحص (`health`/`ping`/`status`) تُسجّل بمستوى `debug` لتقليل الضجيج.
- pino يملك redaction احتياطياً لـ password/token/cookie/authorization.

## المعاملات والتزامن

- العمليات الحساسة (تسجيل، استعادة كلمة، تعيينات r352) تستخدم `$transaction` مع
  فحص داخل المعاملة، وأقفال `pg_advisory_xact_lock` حيث يلزم (كرسي التعيين).
- `tokenVersion` في `User` هو مفتاح الإبطال الجماعي (D3)؛ تحديثات كلمة المرور/الجلسة
  تُقارن وتُحدَّث ذرّياً عبر `updateMany({ where: { tokenVersion } })`.
- idempotency عبر `IdempotencyRecord` (مفتاح المستخدم+المسار+hash) — راجع القيد المعروف
  في `NOT-DONE.md` (تزامن الطلبات المتطابقة).

## الجدولة (داخل العملية)

| التوقيت | المهمة | المصدر |
|---|---|---|
| بعد 5 ثوانٍ من الإقلاع + كل 24 ساعة | تقليم `LoginEvent` الأقدم من 180 يوماً | `scheduler.ts` |
| كل 24 ساعة | تقليم أجهزة الدفع الخاملة + إيصالاتها | `modules/notifications/push.ts` |
| كل 24 ساعة | تقليم `IdempotencyRecord` المنتهية (r388) | `scheduler.ts` |
| كل 24 ساعة | تقليم رموز إعادة التعيين/التحقق المنتهية والجلسات المبطلة >30 يوماً (r388) | `scheduler.ts` |
| كل 5 دقائق | تسوية إيصالات Expo | `scheduler.ts` |
| كل ساعة (بوابة الأحد 18:00 UTC) | الملخّص الأسبوعي | `modules/email/outbox.ts` |

كل مهمة best-effort: لا ترمي داخل المؤقّت، وتسجّل الفشل وتعيد المحاولة في الدورة التالية.
في نشر متعدد النسخ يجب استبدال المؤقّت بـ cron/قائد واحد (موثّق في الملف).

## الإيقاف الآمن

`index.ts` يوقف المؤقّتات، يغلق الخادم، يمنع الاتصالات الخاملة، ويقطع Prisma، مع سقف
10 ثوانٍ ثم خروج قسري. `uncaughtException` يخرج فوراً؛ `unhandledRejection` يُسجّل فقط.
