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
