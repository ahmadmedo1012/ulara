# خريطة الـ backend — R388

> المصدر هو الكود. هذه الخريطة تصفه كما هو في رأس الفرع `backend/r388-excellence`
> (قياسات 2026-12-02). عند أي تعارض، الكود يفوز ويُصحَّح هذا الملف في نفس التغيير.

## نظرة سريعة

| البند | القيمة المقاسة |
|---|---|
| الخدمة | Express 4.22 + TypeScript 5.9 + Prisma 5.22 (PostgreSQL) |
| نقاط الدخول | `backend/src/index.ts` (عملية طويلة) · `api/index.ts` مثل serverless على Vercel |
| عدد الملفات في `src/` | 130 ملفاً TypeScript |
| مسارات HTTP | 45 ملفاً في `src/http/routes/` ← 391 عملية على 318 مساراً (مولّد OpenAPI) |
| وحدات النطاق | 14 في `src/modules/` |
| ملفات الاختبار | 127 ملفاً ناجحاً + 1 متخطّى ← 2408 اختباراً ناجحاً + 19 متخطّى |
| نماذج Prisma | 138 نموذجاً · 10 ترحيلات |
| كتالوج API | `docs/api/openapi.json` (يُولَّد بـ `npm run api:openapi`) |

## الشجرة

```
backend/
├─ src/
│  ├─ index.ts              # boot: تحقق DB، جدولة، graceful shutdown
│  ├─ app.ts                # createApp(): كل الـ middleware وتركيب المسارات
│  ├─ env.ts                # إعدادات مركزية مُتحقَّقة بـ zod (fail-fast)
│  ├─ db.ts                 # Prisma singleton + withRetry للاتصال العابر
│  ├─ logger.ts             # pino + redaction للمفاتيح الحساسة
│  ├─ scheduler.ts          # المهام الدورية داخل العملية
│  ├─ http/
│  │  ├─ validate.ts        # validate(schema, source)
│  │  ├─ middleware/
│  │  │  ├─ auth.ts               # Bearer access token (+ optional)
│  │  │  ├─ requestContext.ts     # r388: correlation id + access log + no-store
│  │  │  ├─ rateLimit.ts          # global/auth/route limiters
│  │  │  ├─ idempotency.ts        # Idempotency-Key على POSTs الحساسة
│  │  │  ├─ institution.ts        # سياق المؤسسة
│  │  │  ├─ requireRole.ts / requireCapability.ts
│  │  │  └─ errorHandler.ts       # مغلّف الخطأ الموحّد
│  │  └─ routes/*.routes.ts       # 45 ملف مسارات
│  ├─ modules/                    # منطق النطاق القابل للاختبار
│  │  ├─ auth/                    # login/refresh/sessions/reset/lockout/policy
│  │  ├─ ai/                      # knowledge, stt, transcript
│  │  ├─ email/                   # outbox + verification
│  │  ├─ notifications/           # push/preferences/fire
│  │  ├─ invites/ feedback/ live/ milestones/ onboarding/ search/ theme/ users/
│  │  ├─ institution/ r352/
│  ├─ lib/                        # أدوات مشتركة: jwt, password, permissions,
│  │                              # governance, storage, pdf, privacy, pagination…
│  └─ types/                      # express.d.ts + تعريفات محلية
├─ prisma/
│  ├─ schema.prisma               # 138 نموذجاً
│  ├─ migrations/                 # 0001 … 0010_r388_retention_indexes
│  └─ seed*.ts
├─ scripts/                       # openapi، migrate-deploy، rotate/provision…
└─ tests/
   ├─ http/ contract/ modules/    # اختبارات وحدة/HTTP بدون DB
   └─ integration/                # قاعدة محلية مؤقتة فقط (مستثناة من npm test)
```

## قواعد الاعتماد

- `lib/` لا يستورد من `http/` ولا من `modules/` (أدوات عامة في الأسفل).
- `modules/<x>/` لا يستورد من `http/routes/`.
- `http/routes/*` يستورد من `lib/` و`modules/` و`db.ts`.
- الاستيراد العميق بين وحدتين يمر عبر الواجهة العامة للوحدة (`service.ts` / `router.ts` / `*.dto.ts`).

## ما لا يزال غير مثالي (بصدق)

- كثير من المعالجات ما زالت سميكة داخل ملفات المسارات؛ طبقة repositories منفصلة غير موجودة.
  المنطق القابل للاختبار يُستخرج إلى `lib/` أو `modules/` عند تعديله (النمط المعتمد في r388).
- `r352-*` ملفات كبيرة موحّدة حسب المجال، لا حسب الطبقة. تقسيمها تغيير واسع غير مبرَّر بلا اختبارات عقد أوسع.
- لا توجد قاعدة PostgreSQL محلية في بيئة هذا الفرع، لذلك اختبارات `tests/integration` والترحيل
  لم تُشغَّل هنا — راجع `NOT-DONE.md`.
