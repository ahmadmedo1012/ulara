# تشغيل الـ backend — R388

## التشغيل محلياً

```bash
npm install
# متغيرات إلزامية: DATABASE_URL, JWT_ACCESS_SECRET, JWT_REFRESH_SECRET (≥32)
npm run dev            # backend على :4000 (tsx watch)
npm run dev:web        # الواجهة على :5173 و /api يمر إلى :4000
```

فحوص سريعة:

```bash
cd backend
npx tsc --noEmit && npx tsc --noEmit -p tsconfig.test.json
npx vitest run                       # بلا قاعدة بيانات
npx prisma validate
```

## متغيرات البيئة

المصدر والتحقق: `backend/src/env.ts` (zod، فشل مبكر). أسماء المجموعات:

- **إلزامية**: `DATABASE_URL`, `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`.
- **الجلسات**: `JWT_ACCESS_TTL` (افتراضي `15m`), `JWT_REFRESH_TTL` (`7d`).
- **الشبكة**: `PORT`, `NODE_ENV`, `CORS_ORIGINS` (قائمة صريحة؛ الإنتاج افتراضه أصل واحد).
- **التخزين**: `STORAGE_DRIVER` (`local|s3|postgres`)، `STORAGE_DIR`، `S3_*`.
- **البريد**: `MAIL_PROVIDER` (`none|resend|brevo`), `MAIL_API_KEY`, `MAIL_FROM`, `APP_ORIGIN`, `RESEND_WEBHOOK_SECRET`.
- **AI**: `AI_PROVIDER` (`local|openai`), `AI_BASE_URL`, `AI_API_KEY`, `AI_MODEL(S)`, `AI_TIMEOUT_MS`,
  `STT_API_URL/KEY/MODEL`.
- **الإشعارات/الإصدارات**: `PUSH_ENABLED`, `EXPO_ACCESS_TOKEN`, `MIN_APP_VERSION`, `LATEST_APP_VERSION`,
  `MIN_VERSION_CODE`, `LATEST_VERSION_CODE`, `APP_DOWNLOAD_URL`.
- **داخلي**: `INTERNAL_SERVICE_TOKEN` (يفشل مغلقاً عند غيابه).

لا تُطبع القيم في السجلات أو التذاكر. `.env` غير متعقّب.

## نقاط الفحص

| المسار | الاستخدام | ملاحظة |
|---|---|---|
| `GET /api/v1/ping` | liveness للهاتف/المنصة | صفر DB |
| `GET /api/v1/status` | حالة القاعدة + أوضاع التشغيل | ping DB بسقف 5 ثوانٍ |
| `GET /api/v1/health` | فحص نشر/منصة | 30/دقيقة/IP، 503 عند فشل DB |

## السجلات والتشخيص

- JSON عبر pino. كل طلب: `msg: "http_request"` مع
  `requestId, method, path, status, durationMs, userId?`.
- ابحث بـ `requestId` لربط شكوى المستخدم (ترويسة `X-Request-Id` في استجابته) بالسجل.
- لا query string/IP/بريد/رموز في السجل. `emailLogRef` يجزّئ البريد عند الحاجة للربط.
- أخطاء 5xx تُسجّل مع stack وتُنشئ `OperationalAlert` مُخفَّضة التكرار؛ 4xx لا تُنشئ تنبيهات.

## الجدولة والتقليم

| كل | ماذا | نافذة |
|---|---|---|
| إقلاع + 24س | `LoginEvent` | 180 يوماً (يغطي تحليلات 30 يوماً) |
| 24س | أجهزة دفع خاملة/إيصالات | حسب `notifications/push.ts` |
| 24س | `IdempotencyRecord` منتهية | 24س من الإنشاء |
| 24س | رموز استعادة/تحقق منتهية + جلسات مبطلة | 30 يوماً للجلسات |
| 5 دقائق | إيصالات Expo | — |
| ساعة (الأحد 18:00 UTC) | ملخّص أسبوعي | مرة/أسبوع |

كلها best-effort ولا تُسقط العملية. في نشر متعدد النسخ انقلها إلى cron بقفل قائد.

## الترحيلات

```bash
npm run db:migrate     # محلياً فقط، على قاعدة تطوير
npm run db:deploy      # في النشر (scripts/migrate-deploy.mjs)
```

- ترحيلات R388 إضافية فقط: فهارس (`0010_r388_retention_indexes`)، بلا حذف/تغيير أعمدة.
- لا تشغّل ترحيلاً على قاعدة إنتاج من جهاز مطوّر.
- قبل أي ترحيل: فرع النسخة الاحتياطية `backup/pre-r388-2026-12-02` (من main) + نسخة DB
  عبر `npm run db:backup` إن كان لديك اتصال.

## التراجع (Rollback)

1. الكود: أعد نشر الالتزام السابق (لا force-push، لا إعادة كتابة تاريخ).
2. الترحيل: لا يلزم تراجع بيانات — الفهارس فقط. للتنظيف الاختياري:
   `DROP INDEX IF EXISTS "PasswordResetToken_expiresAt_idx";` … (القائمة في رأس ملف الترحيل).
3. إن كان سبب التراجع هو حمل قاعدة البيانات، أوقف الجدولة مؤقتاً بدل حذف الفهارس.

## استكشاف الأعطال

| العرض | افحص أولاً |
|---|---|
| 503 `DB_UNAVAILABLE` | `/health`، تجمع الاتصالات/`P2024`، حالة Neon، ثم السجلات بنفس `requestId` |
| 429 متكرر | هل خلف NAT مشترك؟ الحد العام 1000/15د؛ حدود المسارات المكلفة مستقلة |
| «جلسة غير صالحة» بعد نشر | تطابق `JWT_ACCESS_SECRET`/`JWT_REFRESH_SECRET` بين النسخ |
| رفع PDF يفشل 413 | سقف المنصة (Vercel 4MB) مقابل `maxPdfUploadBytes` في `/status` |
| بريد لا يصل | `MAIL_PROVIDER`، `MAIL_API_KEY/FROM`، ثم `EmailOutbox` وسجل الإرسال |
| ردود AI محلية | نفاد حصة المزوّد/429 — الرد الوسم `degraded: true` مقصود وليس عطلاً |
