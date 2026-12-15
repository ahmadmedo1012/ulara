# SECURITY-FINDINGS — r430 (Vex Defensive Security Review)

> الغرض: توثيق نتائج المراجعة الدفاعية لدورة **r430** (فرع `r430/vex-security`) وما أُصلح مع اختبارات ارتداد، وما بقي عمدًا، وما عُثر عليه خارج نطاق الحزمة للتنفيذ من الفرق المالكة أو المالك فقط. سياسة الإفصاح: [`SECURITY.md`](./SECURITY.md).

## 1. نموذج التهديد المختصر (Threat Model)

- **الأصول الحساسة:** توكنات الجلسة (`accessToken` + كوكي التحديث `httpOnly`)، روابط استعادة كلمة المرور، عزل بيانات المؤسسات والكليات (`Institution` / `OrgUnit` / `Faculty`)، بنك الأسئلة ونماذج الاختبارات، سجلات الطلبة والكوادر الشخصية (`nationalId`, `email`, `phone`, `address`)، ومفاتيح التشغيل (`DATABASE_URL`, `JWT_*`, `AI_*`, `MAIL_*`, `VERCEL_TOKEN`).
- **حدود الثقة:** المتصفح وتطبيق الجوال (عميل غير موثوق) ← بوابة Vercel/CORS/CSP ← Express API (`authenticate` → `requireInstitution` → وسيط الصلاحيات والقدرات) ← PostgreSQL / مزوّدات AI والبريد الخارجية ← مسارات CI/CD (لا سيما المراحل الحاملة للأسرار).
- **المهاجم المفترض:** مستخدم مصادَق عليه داخل مؤسسة (يحاول IDOR أو تصعيد دور عبر مؤسسة أخرى)، مرسِل طلبات عامة (`Host`/`Origin` spoofing)، أو قارئ/معدل في مسارات البناء وواجهات العرض.

## 2. ما أُصلح داخل حزمة الأمان (`r430/vex-security`)

| البند | الخطورة | الموقع | الإصلاح واختبار الارتداد |
|---|---|---|---|
| تجاوز فحص اعتماديات AI/البريد عند تغيير `STORAGE_DRIVER` | عالية | `backend/src/env.ts` · `backend/src/lib/jwt.ts` | تصدير `buildEnvSchema` وإزالة ربط `MAIL_*`/`AI_*` بشرط `STORAGE_DRIVER === 's3'`؛ دعم وحدة `ms` في `parseDurationMs` (`be7c71a5` · `tests/security/env-jwt.test.ts`) |
| تسميم ترويسة `Origin` في روابط إعادة تعيين كلمة المرور، وIDOR عبر المؤسسات، وحذف دفعة التجربة عبر المؤسسات | حرجة | `backend/src/lib/sanctioned-url.ts` · `auth.routes.ts` · `users.routes.ts` · `demo-cohort.ts` | تقديم `resolveTrustedAppOrigin` المقيّد بـ `corsOrigins`/`APP_ORIGIN`؛ قصر `/users/:id/reset-link` و`/users/demo-cohort` على مؤسسة المستدعي النشطة ومنع غير `OWNER` من استهداف `OWNER` (`17b4c1ba` · `tests/security/password-reset-security.test.ts`) |
| تصعيد الصلاحيات بين المؤسسات عبر `User.role` العالمي | حرجة | `backend/src/modules/auth/auth.service.ts` · `backend/src/http/middleware/institution.ts` | ربط `role` داخل JWT و`req.user.role` في `requireInstitution` بدور العضوية النشطة في المؤسسة المحددة لغير `OWNER` (`ae7d2269` · `tests/security/membership-role-elevation.test.ts`) |
| تسرب وكتابة عبر المؤسسات في البث الحي والبحث والمساقات والمناهج والأبحاث وروابط `websiteUrl` (Stored XSS) | حرجة/عالية | `permissions.ts` · `courses.routes.ts` · `search.routes.ts` · `live.routes.ts` · `curriculum.routes.ts` · `learning.routes.ts` · `teacher-profile.routes.ts` | تقييد `offeringVisibilityFilter` و`callerSessionWhere` وعمليات المحاضرات والأبحاث بـ `institutionId`، وتمرير `institutionId` إلى `getEffectiveCapabilities`، وقصر `websiteUrl` على `http(s)://` عبر `isSanctionedExternalWebsiteUrl` (`b13a1463` · `tests/security/tenant-isolation-routes.test.ts`) |
| كشف قائمة المراجعة/القوالب عبر المؤسسات وتسريب PII في دلائل المتعلمين والكوادر | عالية | `exam-helpers.ts` · `exams.routes.ts` · `r352-academic.routes.ts` · `r352-people.routes.ts` | عزل `moderation-queue` و`templates/:id` و`question-bank/:id/moderate` بالمؤسسة؛ تقليص حقول PII (`nationalId`, `birthDate`, `phone`, `email`, `address`) لغير المخولين (`fe85bf01` · `tests/security/exams-and-pii-security.test.ts`) |
| غياب التحقق من مخطط `fileUrl` في عقود r352 وغياب ترويسة `Permissions-Policy` في Express | متوسطة | `backend/src/modules/r352/dto.ts` · `backend/src/app.ts` | إلزام `fileUrl` ببروتوكول آمن (`isSanctionedMediaUrl \|\| isSanctionedExternalWebsiteUrl`) ومطابقة ترويسة `Permissions-Policy` في Express مع `vercel.json` (`61d9496a` · `tests/security/r352-url-and-headers.test.ts`) |
| تقوية مسارات النشر غير المحمولة وإضافة بوابة فحص أمني PR | متوسطة | `.github/workflows/{deploy,deploy-smoke,security}.yml` | إضافة `persist-credentials: false` على checkouts في `deploy`/`deploy-smoke`، نقل `${{ github.sha }}` و`${{ github.event_name }}` إلى `env:`، فك أنابيب `curl \| python3`، وإضافة `security.yml` بـ `semgrep` و`npm audit --omit=dev` واختبارات الأمان (`ea607a18`) |

## 3. نقاط تم التحقق من سلامتها (Verified Safe)

- **الاستعلامات الخام (Prisma `$queryRawUnsafe` / `$executeRawUnsafe`):** في `backend/src/modules/milestones/service.ts:62` و`backend/src/http/routes/r352-appointments.routes.ts:163` تستخدم معاملات مقيّدة (`$1`, `$2`) دون وصل نصي — لا حقن SQL.
- **مسار الذكاء الاصطناعي (`backend/src/http/routes/ai.routes.ts`):** يصفّي رسائل `SYSTEM` المخزنة من جهة العميل، ويفرض حصص وميزانيات `AiQuota`/`AiBudget` لكل مؤسسة، ولا يمرّر أسرارًا أو أدوات تنفيذية للنموذج.
- **فحوص الحزمة والمكتبات:** `npm audit --omit=dev --audit-level=high` = `0 vulnerabilities`، فحص `semgrep` على `backend/src` و`api` و`vercel.json` ومسارات العمل غير المحمولة = `0` تنبيهات، `scripts/check-csp-hash.sh` = أخضر، وفحص الرؤوس الحي السلبي على `https://ulara.vercel.app/` يثبت حضور `Content-Security-Policy` و`Strict-Transport-Security` و`X-Frame-Options: SAMEORIGIN` و`Referrer-Policy: no-referrer` و`Permissions-Policy` و`Cross-Origin-Opener-Policy: same-origin`، و`cache-control: no-store` على `/api/v1/ping`.

## 4. ما عُثر عليه خارج حزمة الأمان (للتقرير دون تعديل)

1. `apps/mobile/app.config.ts` (سطور 61–68, 144–167): لم يُضف `android:allowBackup="false"` في `AndroidManifest` عبر plugin الإعداد. التوصية: تعيين `"android:allowBackup": "false"` في إضافة `withLoopbackCleartext` أو إضافة مخصصة.
2. `apps/mobile/src/lib/updates.tsx:175`: استدعاء `Linking.openURL(updateUrl)` دون التحقق المسبق من `https://`. التوصية: قصر الفتح على روابط `https://` الموثوقة.
3. `frontend/src/pages/teacher/TeacherProfilePage.tsx:418`: عرض `<a href={profile.websiteUrl}>` مباشرة (تم قصره في الخلفية على `http(s)://`؛ يُنصح بإضافة دفاع عميق في الواجهة أيضًا).
4. `frontend/src/pages/AuthPage.tsx:146`: لوحة الحسابات التجريبية مفعّلة افتراضيًا ما لم يُمرَّر `VITE_SHOW_TEST_ACCOUNTS=0` أثناء البناء.
5. `frontend/src/stores/auth.store.ts:242-267`: يبقي `accessToken` قصير العمر في `sessionStorage` بينما يبقى `refreshToken` في كوكي `HttpOnly` (مقايضة معمارية مقبولة مع CSP وعمر التوكن القصير).
6. مسارات CI الخاصة بالجوال (`.github/workflows/mobile*.yml`): رصد `semgrep` استبدالات `${{ github.* }}` أو أنماط `curl` في السكربتات المضمنة (ضمن حزمة `deepai-b`).

## 5. ما بقي عمدًا وما يخص المالك فقط (Owner-only)

- **الديون المعتمدة من r427 (دون تغيير):** **TD-12** (`style-src 'unsafe-inline'`)، **TD-13** (3 تنبيهات متوسطة تطويرية فقط لـ `svgo`/`css-what`)، **TD-14** (24 تنبيهًا متوسطًا في شجرة تطوير/بناء Expo & Jest).
- **فحوص تحتاج قاعدة بيانات PostgreSQL فعلية:** اختبارات التكامل في `backend/tests/integration/` تم تجاوزها في البيئة المحلية لغياب `DATABASE_URL` حي — تشغيلها مضمون عبر مسار `ci.yml` (`db-integration`) و`deploy-smoke.yml` (`smoke-isolated`).
- **بيد المالك فقط:** تفعيل Push Protection / Secret Scanning في إعدادات مستودع GitHub مع «الإبلاغ الخاص عن الثغرات»، وتدوير أي قيم حساسة إن كانت قد ظهرت تاريخيًا خارج اختبارات الوهم قبل أرشفة المستودع، ومراجعة تفعيل نطاق مخصص إذا رُغب لاحقًا بتقييد معاينات Vercel عبر SSO دون إغلاق الدومين العام `ulara.vercel.app`.
- **تم ضبطه في Vercel بتوجيه المالك (يسري مع النشر الإنتاجي القادم على `main`):** تعيين `ULARA_TEST_ACCOUNTS=0` و`VITE_SHOW_TEST_ACCOUNTS=0` لبيئة `production` مع إبقائهما `1` لبيئة `preview`، والإبقاء على `NODE_ENV` مُدارًا تلقائيًا من وقت تشغيل Vercel حتى لا تتخطى خطوة `npm ci` حزم التطوير (`scripts/warn-node-env.mjs`). التحقق من إعدادات الحماية المفعّلة أصلًا (`directoryListing: false`, `gitForkProtection: true`, `protectedSourcemaps: true`, `autoExposeSystemEnvs: true`).
