# ULARA r397 — خطة التنفيذ الذاتي الكاملة (P4 → P8)

> **عقد المهمة:** أنت المنفّذ الوحيد. نفّذ هذه الخطة من أولها إلى آخرها **دون توقف ودون سؤال**،
> والتسليم النهائي = الفرع `design/r397-integration` مدفوعًا إلى `origin` بكل commits العمل،
> وبواباته خضراء، و`SCORECARD.md`/‏`HANDOFF.md` تحملان أرقامًا مقاسة، وتقرير تسليم نهائي.
> المالك فوّضك صراحةً: "كل الصلاحيات… يقوم بكل شيء بلا توقف ويسلّمني الناتج النهائي في الفرع".
> لا تطلب موافقة، ولا تنتظر تدخلًا، ولا تُنهِ الجولة قبل الدفع.

## 0) اقرأ أولًا (بهذا الترتيب)

1. هذه الخطة كاملة.
2. `docs/redesign/r397/{FINDINGS,SCORECARD,HANDOFF,QUEUE,OWNERSHIP}.md`.
3. `/home/rh2011/Downloads/ulara-r397.md` — خطة التسليم الأصلية وتفاصيل المراحل 4→8.
4. `docs/redesign/r397/spec/specify.md` و`docs/redesign/r397/CONTRAST.md` (للخلفية).
5. الشيفرة تغلب الوثائق عند أي تعارض؛ وأي رقم في الوثائق قديم حتى تثبته بقياس جديد.

## 1) الحالة المقاسة (مرجع البداية — أعِد قياسها بنفسك قبل أي تعديل)

| البند | القيمة |
|---|---|
| شجرة العمل | `/home/rh2011/wt/r397-integration` — **لا تعمل خارجها** |
| الفرع | `design/r397-integration` (HEAD `88e1c4db`، متقدّم 5 عن origin) |
| الهوية | **«القرمزي والحبر والورق» / Crimson & Engraved Ink**: ورق `#F3F1E9` · حبر `#121212` · قرمزي `#C82924` · ذهب `#AE9C74` · ليلي `#121212`/`#1D1D1D`/`#2C2C2E` |
| البندل | **FAIL 880.3 KB gz / سقف 878** (156 chunk؛ entry 46.8/92 ✔ · pdf 93.5/110 ✔) |
| بوابات التصميم الثماني | PASS عند البداية |
| المسارات | 183 `<Route>` في `frontend/src/App.tsx` |
| F-001..F-005 | مفتوحة في `FINDINGS.md` |

## 2) القواعد غير القابلة للتفاوض

1. **سقف البندل 878 لا يُرفع**، ولا أي سقف/ratchet/baseline. الحل: وزن أقل مقيس.
2. لا إضعاف/تخطي/تعديل تأكيد لتمرير بوابة. **E2E والكونتراكت قانون:** أصلح الـ markup.
3. لا `amend`/`rebase`/`force-push`، ولا دفع إلى `main`. الدفع مسموح **لهذا الفرع فقط**.
4. لا اسم للموقع المرجعي المرفوض في أي ملف متتبع/commit (`zero-trace`)، ولا نسخ كود أو أصول منه.
5. لا `DATABASE_URL`، لا `npm run build` من الجذر، لا migrate/seed. البناء: `npm --prefix frontend run build`.
6. لا hex/radius/spacing/motion خارج توكنز؛ لا تعديل توكنز عالمية يدويًا من أجل لون قسم.
7. لا لمس `.github/workflows/` ولا `scripts/` (بوابات/سقوف) ولا الأرشيف (`stash@{0}`، `9d284a1b`، `3c6d7856`، `537de5c5`).
8. لا أسرار في الملفات/السجلات؛ لا تطبع `.git/config` أو الريموت أو أي token.
9. لا مخرجات build أو `test-results`/لقطات داخل git. الأدلة الثقيلة في `/home/rh2011/ulara-evidence/r397/`.
10. بعد كل بناء: `git checkout -- frontend/src/data/apk-release.generated.ts` قبل الـ commit.
11. لا تترك خادم تطوير يعمل بعد انتهاء أي خطوة. لا تلمس `node_modules`.
12. أي commit يجب أن يترك الشجرة **خضراء**؛ لا تُدفع جولة حمراء.

## 3) القرارات المفوّضة مسبقًا (نفّذها، لا تسأل)

| # | القرار | القرار المعتمد |
|---|---|---|
| D1 | مستند DOM مقابل تجربة الاستبدال | **(أ) التجربة طبقة فوق المستند الدلالي**: يبقى `LandingPage`/`.w369` مركّبًا، ويُركَّب `ExperienceShell` كطبقة `position: fixed` عليا بعد أول إطار/خمول، مع خروج يعيد المستند. لا يُزال DOM الدلالي أبدًا. |
| D2 | هامش البندل | تقليل وزن مقيس فقط؛ يُفضّل ≤ 874 KB. ممنوع رفع السقف. |
| D3 | EFI بلا لقطات مرجع | قِس المعايير القابلة للقياس آليًا فقط، وعلّم البصري «غير مُقيَّم» — لا تخترع درجة. |
| D4 | الدفع | **مصرّح**: `git push -u origin design/r397-integration` (بلا force). Draft PR إن توفّر token، وإلا يكفي الفرع. |
| D5 | تعارض اختبار مع التركيب الجديد | أصلح التركيب ليمرّ الاختبار؛ لا تُغيّر التأكيد. فقط إن تغيّر العقد فعليًا: حدّث التوقّع مع إبقاء الثابت محفوظًا ووثّق السبب. |
| D6 | P2 (394) | هدف ≤ 118. ابدأ بالأرخص: `fonts` (14) ثم `bounced` (78) ثم `crowded` (302). إن تعذّر الـ sweep بيئيًا: وثّق ولا تدّعِ أرقامًا. |
| D7 | تسمية `--lapis-field`/`tone:'lapis'`/`.is-lapis` الداخلية | توحيدها إلى `crimson` **اختياري**: افعله فقط إن مرّت كل الاختبارات والبوابات؛ وإلا سجّله دينًا. |
| D8 | الغموض | اختر الخيار الذي يُبقي البوابات خضراء ويطابق نص الخطة، ووثّق القرار في `HANDOFF.md`. |

## 4) خريطة العمل — بالمراحل والبوابات

> بعد كل بند: `git add -A` (بعد إعادة ملف APK) ثم commit بصيغة `type(r397): subject`.
> بعد كل مرحلة: بطارية البوابات الكاملة (أدناه) + بناء + بندل.

### P4.0 — إنقاص البندل إلى GREEN (أولوية 0، أول عمل)

- مرجع: `npm --prefix frontend run build && node scripts/check-bundle-size.mjs`.
- أثقل الحزم: `pdf` 93.5 · `charts` 65.8 · `react` 57.0 · `index` 46.8 · `experience` 40.1 · `OwnerPages` 27.2 · `schemas` 23.5 (gz).
- مسارات مقاسة (قِس أثر كل تغيير منفردًا):
  1. **تكرار بين الحزم**: ابحث عن وحدات مضمّنة مرتين (بصمات `Chart.js v`/`zod`/`pdfjs` في أكثر من chunk) وأصلح سبب الازدواج.
  2. **`lucide`**: 141 استيرادًا؛ تأكد من غياب `import * as` أو map كامل. حزمة `lucide-*.js` ≈ 56.5 KB raw.
  3. **`charts`**: راجع `frontend/src/lib/chartTheme.ts` و`ChartJS.register` في الصفحات — احذف تسجيل عنصر غير مستخدم فقط بإثبات.
  4. **`schemas`/`zod`**: هل يلزم في مسار الإقلاع لكل مستخدم؟ انقله خلف حدّ المسار إن أمكن بلا تغيير سلوك (قِس الكلي).
  5. أي مرشّح آخر: قياس كامل قبل/بعد. ممنوع الحذف الأعمى.
- القبول: البندل PASS، والرقم قبل/بعد وسبب كل اقتطاع في رسالة الـ commit. إن استُنفدت المحاولات المشروعة: أبلغ بالقياسات ولا تلمس السقف.

### P4.1 — تصحيح هوية المصادر (أولوية 0، بعد البندل)

الألوان قرمزية فعلًا لكن اسم «Ink & Lapis» ما زال في مصادر متتبَّعة. صحّح **النص/التعليق** فقط:

- `shared/design-tokens.json`: `$doc` السطر 4، والسطر 347 (radius)، والسطر 358 (motion) → الهوية الصحيحة، ثم `npm run tokens:build` و`npm run tokens:check`. لا تلمس السطر 300 (صحيح).
- `frontend/src/styles/fonts.css:2` · `frontend/src/styles/tokens/tokens.css:790,813,1522` · `frontend/src/brand/mark.ts:37` · `apps/mobile/src/brand/mark.ts:37` · `backend/src/lib/mail.ts:129-130` · `apps/mobile/src/motion/presets.test.ts:29`.
- `docs/redesign/r397/{FINDINGS,HANDOFF,QUEUE}.md` — الاسم الصحيح، والأرقام تبقى كما قيست.
- **أعد بناء `CONTRAST.md`** من قيم التوكنز الحالية بحساب WCAG فعلي (سكربت node بسيط للـ relative luminance، بلا مكتبات). لا أرقام منسوخة.
- لا تعِد كتابة `audit-lane-*.md` (سجل تاريخي).
- القبول: `tokens:check` + `zero-trace` + `check-colors` PASS، ولا `lapis` في مصادر الهوية الحالية.

### P4.2 — الصدفة والأخطاء والقانونية والورقة

- الملفات: `frontend/src/styles/{errors,legal}.css`، `frontend/src/styles/landing/r369-{shell,app,pages}.css`، `frontend/src/components/**/Sheet.tsx` + `SheetFrame.tsx`، `unified-parity.css` عند الحاجة.
- المطلوب: لا hex/قيم قديمة، توكنز فقط، تباين AA، RTL، light/dark، حالات focus/disabled. **لا إعادة كتابة شاملة** — أصلح ما يخالف فقط.
- القبول: `check-colors --strict` + `check-raw-css --strict` + `check-motion-tokens` + `stylelint-gate` PASS بلا رفع عدّادات.

### P4.3 — المصادقة

- المسارات: `/auth`، `/auth/register`، `/auth/forgot-password`، `/auth/reset-password`.
- تحقق من الهوية والتباين وRTL والـ 390px وكل الحالات (خطأ/تحميل/نجاح). القمع **5 تسجيل + 5 دخول** محفوظ.
- القبول: اختبارات auth/funnel الخضراء + بوابات التصميم.

### P4.4 — الرسوم البيانية

- `frontend/src/lib/chartTheme.ts`: لا hex؛ يقرأ computed CSS vars عند الاستدعاء. لا تغيير عقد.
- تحقق أن كل تسجيلات `ChartJS.register` لا تسجّل عناصر غير مستخدمة (بالتوازي مع P4.0).
- القبول: اختبارات الرسوم القائمة تمرّ.

### P4.5 — إغلاق F-001..F-005 بإثبات

| المعرّف | الموضع | المطلوب |
|---|---|---|
| F-001 | `DesignPage.tsx:1023-1027` (`.icon-btn`) | السبب أن أرضية 44px في `components.css:504`/`layout.css:1424`/`unified-parity.css:1146` تُكسر بقاعدة نطاق أو حاوية. أصلح القاعدة وقيّد القياس بـ Playwright على `/__design` (≥44×44). |
| F-002 | `LecturePlayerPage.tsx` | axe `label-content-name-mismatch`: الاسم الحسوب يحتوي النص المرئي. أصلح النص/الاسم. |
| F-003 | `SettingsPage.tsx` (8) | نفس القاعدة. افحص كل عنصر تفاعلي بأيقونة+نص. |
| F-004 | `LegalPages.tsx` + `legal.css` (`/legal/cookies`) | CLS 0.113 ≤ 0.1: احجز مساحة (aspect-ratio/min-block-size/`contain-intrinsic-size`/خط). قِس بـ PerformanceObserver. |
| F-005 | P2 عام | يغطّيه P4.6. |

- القبول: كل صف يُغلق في `FINDINGS.md` بدليل مقاس (أمر + ناتج)، لا بادعاء.

### P4.6 — تقليل P2 (هدف ≤ 118)

- شغّل الـ sweep: `node docs/redesign/r376/sweep.mjs --matrix=full --out /home/rh2011/ulara-evidence/r397/sweep-p4.json` (خادم محلي على 5397 `--strictPort` في الخلفية، واقتله بعدها).
- رتّب: fonts (14) → bounced (78) → crowded (302). أصلح الأنماط العامة `frontend/src/styles/**` (خطوط `font-display`/`size-adjust`، كثافة الشبكات، `dvh`) بلا رفع أي ratchet.
- القبول: رقم P2 المُقاس بعد الجولة مكتوب في `SCORECARD.md`، و`stylelint-gate` لم يرتفع.

### P4.7 — الموبايل والبريد

- `cd apps/mobile && npm run typecheck && npx jest && npm run contract-check` — أصلح ما ينكسر بالهوية فقط.
- `cd backend && npx vitest run tests/modules/mail.test.ts`.
- صحّح تعليقات الهوية في `mail.ts` ومزامنة `MARK_COLORS` إن لزم.

### P5 — المستند + مصالحة e2e (بلا إضعاف)

- نفّذ D1: `LandingPage` يبقي المستند الدلالي مركّبًا؛ `ExperienceShell` طبقة `fixed` عليا تُركَّب بعد الخمول، و`onExitToDocument` يخفيها ويُظهر المستند. لا تُزل `.w369` من DOM.
- شغّل حزم الهبوط الـ 13 (38 حالة): `cd frontend && ULARA_E2E_BASE_URL=http://127.0.0.1:5397 npx playwright test tests/e2e --workers=4`.
- أصلح الـ markup لا التأكيدات. سجّل الفشل المتبقي بسببه المعماري في `SCORECARD.md` إن وُجد، ولا تخفِه.
- القبول: 0 فشل أو قائمة موثّقة صراحةً بسببه.

### P6 — تغطية الـ 183 مسارًا

1. استخرج المسارات آليًا من `App.tsx` (سكربت، ممنوع العدّ اليدوي).
2. شغّل sweep على المصفوفة الكاملة إن أمكن بيئيًا؛ اللقطات في `/home/rh2011/ulara-evidence/r397/sweep`.
3. أنشئ `docs/redesign/r397/COVERAGE.md` جدولًا: `| # | المسار | الدور | الفئة | 1440 فاتح/داكن | 390 فاتح/داكن | P0/P1 | الحالة |`.
- القبول: عدد الصفوف = عدد `<Route>` لحظة التشغيل (183 أو ما يثبته السكربت)، ولكل صف دليل أو استثناء موثّق.

### P7 — البطارية الكاملة والحوكمة

- `bash scripts/verify.sh` كاملًا (أنت acting integrator) + `bash scripts/gates/size-gate.sh`.
- حدّث `SCORECARD.md` بكل رقم مقاس فعليًا (P0/P1/P2، LH إن توفّر، البندل، EFI القابل للقياس).
- `EFI.md`: المعايير القابلة للقياس فقط؛ البصري «غير مُقيَّم» حتى تتوفر لقطات مرجع.
- `HANDOFF.md`: ما نُفّذ، الأرقام، القرارات المتخذة (D1..D8)، المتبقي، المخاطر.
- `docs/` تحت السقف (`bash scripts/gates/size-gate.sh`).

### P8 — التسليم في الفرع (إلزامي)

1. `git status` نظيف؛ لا `dist`/`test-results`/`apk-release.generated.ts`.
2. `git push -u origin design/r397-integration` (بلا force). إن رُفض: `git pull --ff-only` ثم أعد المحاولة؛ لا rebase.
3. Draft PR نحو `main` عبر GitHub REST API إن وُجد token في البيئة (`GITHUB_TOKEN`/`GH_TOKEN`) — بلا طباعته، وبلا دمج. إن لم يوجد: الفرع وحده هو التسليم.
4. تقرير نهائي بالعربية: commits، رقم البندل النهائي، نواتج البوابات، ما أُغلق من F، ما تبقّى وسببه، رابط PR إن وُجد.

## 5) حلقة التنفيذ وبروتوكول الفشل

- **الحلقة:** قِس → أصغر تغيير → بوابة الهدف → commit → التالي. لا تجمع تغييرات غير مترابطة في commit واحد.
- **الفشل:** أعِد إنتاج الخطأ بأضيق اختبار. أصلح السبب. إن فشلت 3 محاولات: ارجع عن التغيير (`git checkout -- <files>`)، سجّل العائق في `HANDOFF.md`، وانتقل — **لا تُبقي الشجرة حمراء**.
- **الوقت/السياق:** رتّب دائمًا ليصبح الفرع قابلًا للتسليم: البندل + البوابات خضراء أولًا، ثم اتساع P4، ثم P5/P6/P7. كل commit نقطة استئناف.
- **لا توقف:** ممنوع سؤال المالك أو طلب موافقة. توقف فقط عند: (أ) اكتمال كل القبول؛ (ب) عائق مادي يجعل أي تقدم مستحيلًا — عندها سلّم ما يعمل، ادفع، ووثّق العائق.

## 6) بطارية التحقق (بعد كل مرحلة)

```bash
cd /home/rh2011/wt/r397-integration
npm run tokens:build && npm run tokens:check
bash scripts/brand/logo-gate.sh
bash scripts/brand/zero-trace.sh
node docs/redesign/r376/copy-lint.mjs --strict
node scripts/verify-parity-export.mjs
bash scripts/check-colors.sh --strict
bash scripts/check-raw-css.sh --strict
bash scripts/check-icons.sh
bash scripts/check-motion-tokens.sh
bash scripts/check-csp-hash.sh
npm run typecheck && npm run lint
npm test
npm --prefix frontend run build && node scripts/check-bundle-size.mjs
bash scripts/gates/stylelint-gate.sh
```

## 7) فخاخ مثبتة

- `npm run build` من الجذر يهاجر/يبذر قاعدة بيانات — **ممنوع**؛ استخدم `npm --prefix frontend run build`.
- Node 26 يعطي `EBADENGINE` — تحذير لا فشل.
- لا GPU في CI: T2 قد يسقط إلى T0؛ لإثبات T2 استخدم `?t=1.2` المجمّد.
- Playwright browsers في `~/.cache/ms-playwright`؛ غياب WebKit = عائق بيئي يوثّق، لا يُزوّر.
- خادم التطوير في الخلفية على `127.0.0.1:5397 --strictPort`، ويُقتل بعد الجولة.
- `frontend/dist` غير متتبع؛ لا تلتزمه.
- `docs/` قريب من السقف (99.7/102.4 MB): لا صور/فيديو داخله.

## 8) تعريف «انتهى» (سلّم النتيجة)

- [ ] البندل PASS (`≤ 878`، يُفضّل ≤ 874) بلا رفع سقف.
- [ ] بوابات التصميم الثماني + `typecheck` + `lint` + `npm test` خضراء.
- [ ] F-001 وF-004 وF-002/F-003 مغلقة بدليل مقاس (أو عائق موثّق صراحةً).
- [ ] P4.1–P4.7 منفّذة (الهوية/الصدفة/المصادقة/الرسوم/الموبايل/البريد).
- [ ] P5: المستند الدلالي باقٍ + e2e الهبوط 0 فشل أو قائمة موثّقة.
- [ ] P6: `COVERAGE.md` بعدد صفوف = عدد المسارات الفعلي.
- [ ] P7: `SCORECARD.md`/`EFI.md`/`HANDOFF.md` بأرقام مقاسة فقط.
- [ ] `git status` نظيف، والفرع مدفوع إلى `origin/design/r397-integration`، وتقرير التسليم جاهز.
