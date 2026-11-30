# ADR-0006 — قرارات r382: تصميم الدفع، سياسة CSP، تثبيت react-query

التاريخ: 2026-11-30. الحالة: ملزِم. المصادر: `docs/redesign/r382/` (L1–L7).

## 1. تصميم الدفع (Push design)

- القناة: Expo Server SDK (`expo-server-sdk`) فقط؛ **بدون EAS build/submit/update** — Binaries من GitHub Actions حصرًا (r359)، وExpo CLI للتكوين/prebuild/التصدير فقط.
- افتراضيًا مطفأ: `PUSH_ENABLED=false` حتى يحين config المالك (FCM v1 service account + APNs). بدون المفتاح، fan-out لا يفعل شيئًا؛ مسارات التسجيل لا تتأثر.
- القواعد المثبتة بالاختبار: pruning التوكن عندما يظهر `DeviceNotRegistered` في ticket أو receipt؛ استطلاع receipts فقط للـtickets ذات `status:"ok"`؛ ساعات هادئة وتفضيلات per-category؛ حُمولات deep-link آمنة داخل التطبيق فقط.
- خطوات المالك الكاملة: `docs/redesign/r382/PUSH-OWNER-STEPS.md`.

## 2. سياسة CSP (ماتت: style-src 'unsafe-inline' تبقى)

- `frame-ancestors 'self'` و`form-action 'self'` أُضيفا في r381 (مثبتان باختبار `deploy-ops.test.ts`).
- `style-src 'unsafe-inline'` **يبقى**: التطبيق يستخدم React inline `style={}` في مئات المواضع؛ إزالته دون ترحيل nonce كامل يكسر العرض. ترحيل الـnonce هو مشروع مستقل مُجمّع (TD-12 في TECH_DEBT.md) ولا يُفعَّل إلا بحزام المسح أخضر بعد كل خطوة.
- `script-src` هاشات فقط بلا inline (أقوى من الضجيج الإرشادي في Lighthouse) — لا يُضعف لإرضاء استعلامات المتصفحات القديمة.

## 3. react-query: أُزيل التثبيت بعد تشخيص السبب

- التثبيت (`>=5.63.0` محظور) أخفى سباقًا في الاختبار لا خللًا في التطبيق: صفوف التفضيلات تُرسم برموزها قبل اكتمال الاستعلام والزر معطّل حتى تصل البيانات؛ الاختبار نقر الزر المعطّل (no-op) بعد أن غيّرت الإصدارات الأحدث ترتيب الجدولة بدقة.
- القرار: الإصدار `5.108.4` بعد الاختبار الكامل أخضر (3,098/3,098) مع انتظار الاختبارين للحالة المحمّلة (العقد دون تغيير). التفاصيل: `docs/redesign/r382/DEPENDENCIES-r382.md`.

## 4. مسارات رئيسية مؤجلة (ADR note)

`vite 8` + `vitest 5` (مسار الإصلاح الوحيد لثغرات أدوات dev) و`express-rate-limit 8` و`typescript 7` و`react-native-reanimated 4.8.0`: تجاهلات exact-major في `dependabot.yml` حتى جولة ترحيل مخصصة بكل مسار. لا تبنٍّ دون كل البوابات خضراء.
