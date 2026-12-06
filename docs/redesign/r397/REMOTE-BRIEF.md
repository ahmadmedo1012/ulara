# ULARA r397 — خطة الوكيل البعيد (P4 → P8)

> **المهمة:** نفّذ هذه الخطة كاملة بلا توقف وبلا أسئلة، وسلّم الناتج في الفرع `design/r397-integration` مدفوعًا إلى `origin`، وبواباته خضراء. المالك فوّضك بكل الصلاحيات.

## 1) ابدأ من هنا

- المسار: `/home/rh2011/wt/r397-integration` — لا تعمل خارجه. الفرع `design/r397-integration`.
- الحالة المقاسة: البندل **880.3 KB gz / سقف 878 — FAIL** (156 chunk) · entry 46.8/92 ✔ · pdf 93.5/110 ✔ · 183 مسارًا · F-001..F-005 مفتوحة.
- الهوية: **القرمزي والحبر والورق** — ورق `#F3F1E9` · حبر `#121212` · قرمزي `#C82924` · ذهب `#AE9C74` · ليلي `#121212`/`#1D1D1D`/`#2C2C2E`.
- اقرأ للتفاصيل: `docs/redesign/r397/{FINDINGS,SCORECARD,HANDOFF,QUEUE}.md` و`/home/rh2011/Downloads/ulara-r397.md`. **الشيفرة تغلب الوثائق.**

## 2) قواعد صارمة

1. **سقف البندل 878 لا يُرفع** ولا أي ratchet/baseline. الحل: وزن أقل مقيس.
2. لا تضعيف/تخطي/تعديل تأكيد. **E2E والكونتراكت قانون:** أصلح markup.
3. لا `amend`/`rebase`/`force-push`، ولا دفع إلى `main`. الدفع لهذا الفرع فقط.
4. لا اسم للموقع المرجعي المرفوض في أي ملف/commit (`zero-trace`)، ولا نسخ كود/أصول منه.
5. لا `DATABASE_URL`، لا `npm run build` من الجذر، لا migrate/seed. البناء: `npm --prefix frontend run build`.
6. لا hex/radius/spacing/motion خارج التوكنز، ولا تعديل توكن عالمي لأجل قسم.
7. لا لمس `scripts/` ولا `.github/workflows/` ولا الأرشيف (`stash@{0}`، `9d284a1b`، `3c6d7856`، `537de5c5`).
8. لا أسرار في الملفات/السجلات؛ لا تطبع الريموت أو أي token.
9. لا `dist`/`test-results`/لقطات في git؛ الأدلة في `/home/rh2011/ulara-evidence/r397/`.
10. بعد كل بناء: `git checkout -- frontend/src/data/apk-release.generated.ts` قبل الـ commit.
11. كل commit يترك الشجرة خضراء. لا خادم تطوير يبقى يعمل. لا تلمس `node_modules`.

## 3) قرارات محسومة (نفّذها)

| # | القرار |
|---|---|
| D1 | **التجربة طبقة فوق المستند**: يبقى `.w369` مركّبًا، و`ExperienceShell` طبقة `fixed` بعد الخمول، والخروج يعيد المستند. لا يُزال DOM الدلالي. |
| D2 | البندل: تقليل مقيس فقط، يُفضّل ≤ 874. |
| D3 | EFI: قِس القابل للقياس فقط، وعلّم البصري «غير مُقيَّم» — لا تخترع درجة. |
| D4 | الدفع مصرّح: `git push -u origin design/r397-integration`؛ Draft PR إن توفّر token. |
| D5 | تعارض اختبار/تركيب: أصلح التركيب. لا تغيّر التوقّع إلا إذا تغيّر العقد فعلًا مع توثيق. |
| D6 | P2: هدف ≤ 118؛ رتّب fonts (14) → bounced (78) → crowded (302). |
| D7 | أسماء `lapis` الداخلية: توحيدها اختياري إن مرّت كل البوابات. |
| D8 | أي غموض: اختر ما يُبقي البوابات خضراء ووثّقه في `HANDOFF.md`. |

## 4) المراحل

**P4.0 البندل (أولًا، إلزامي).** خفّض ≥3 KB gz بلا رفع سقف. المرشّحون بالقياس: `pdf` 93.5 · `charts` 65.8 · `react` 57.0 · `index` 46.8 · `experience` 40.1 · `OwnerPages` 27.2 · `schemas` 23.5 · `zod` 42 KB raw. افحص: تكرار وحدات بين الحزم، `import * as` في lucide (141 استيرادًا)، تسجيلات `ChartJS.register` غير المستخدمة، `zod` في مسار الإقلاع. قِس أثر كل تغيير منفردًا؛ ممنوع الحذف الأعمى. القبول: `node scripts/check-bundle-size.mjs` PASS + الرقم قبل/بعد في الـ commit.

**P4.1 هوية المصادر.** استبدل «Ink & Lapis» بـ«القرمزي والحبر والورق» في: `shared/design-tokens.json` (السطور 4، 347، 358 — لا 300)، `frontend/src/styles/fonts.css:2`، `tokens/tokens.css:790,813,1522`، `brand/mark.ts:37` (+mobile)، `backend/src/lib/mail.ts:129-130`، `apps/mobile/src/motion/presets.test.ts:29`، و`FINDINGS/HANDOFF/QUEUE`. أعد `tokens:build`/`tokens:check`. أعد بناء `CONTRAST.md` بحساب WCAG فعلي. لا تلمس `audit-lane-*.md`.

**P4.2 الصدفة/الأخطاء/القانونية/الورقة.** `errors.css`، `legal.css`، `r369-{shell,app,pages}.css`، `Sheet.tsx`: توكنز فقط، AA، RTL، light/dark، focus/disabled. إصلاحات موضعية لا إعادة كتابة.

**P4.3 المصادقة.** `/auth`، `/auth/register`، `/forgot-password`، `/reset-password`: الهوية/التباين/RTL/390px/الحالات، والقمع 5+5 محفوظ.

**P4.4 الرسوم.** `lib/chartTheme.ts`: لا hex، يقرأ computed vars، بلا تغيير عقد.

**P4.5 F-001..F-005 بدليل مقاس:**
- F-001: `DesignPage.tsx:1023-1027` — أرضية 44px مكسورة بقاعدة نطاق؛ أصلحها وقِس بـ Playwright (≥44×44).
- F-002: `LecturePlayerPage.tsx` — axe name mismatch: الاسم الحسوب يحتوي النص المرئي.
- F-003: `SettingsPage.tsx` (8) — نفس القاعدة.
- F-004: `/legal/cookies` CLS 0.113 → ≤0.1 بحجز المساحة (aspect-ratio/min-block-size/خط)، وقِس بـ PerformanceObserver.
- F-005: P4.6.
أغلق كل صف في `FINDINGS.md` بدليل (أمر + ناتج).

**P4.6 P2.** `node docs/redesign/r376/sweep.mjs --matrix=full --out /home/rh2011/ulara-evidence/r397/sweep.json` (خادم 5397 `--strictPort`، اقتله بعدها). هدف ≤118 بلا رفع ratchet.

**P4.7 الموبايل/البريد.** `cd apps/mobile && npm run typecheck && npx jest && npm run contract-check` · `cd backend && npx vitest run tests/modules/mail.test.ts`.

**P5 المستند + e2e.** نفّذ D1، ثم حزم الهبوط: `cd frontend && ULARA_E2E_BASE_URL=http://127.0.0.1:5397 npx playwright test tests/e2e --workers=4`. أصلح markup لا التأكيد. القبول: 0 فشل أو قائمة موثّقة.

**P6 التغطية.** استخرج المسارات آليًا من `App.tsx`، شغّل sweep، أنشئ `COVERAGE.md` (`| # | المسار | الدور | الفئة | 1440 فاتح/داكن | 390 فاتح/داكن | P0/P1 | الحالة |`). عدد الصفوف = عدد `<Route>`.

**P7 الحوكمة.** `bash scripts/verify.sh` كاملًا + `size-gate.sh`؛ `SCORECARD.md`/`EFI.md`/`HANDOFF.md` بأرقام مقاسة فقط؛ `docs/` تحت السقف.

**P8 التسليم.** `git status` نظيف (لا dist/test-results/APK) → `git push -u origin design/r397-integration` (بلا force؛ عند الرفض `git pull --ff-only` ثم أعد) → Draft PR عبر GitHub API إن وُجد token بلا طباعته → تقرير عربي: commits، البندل النهائي، البوابات، ما أُغلق، ما تبقّى.

## 5) حلقة العمل والفشل

قِس → أصغر تغيير → بوابة الهدف → commit (`type(r397): subject`) → التالي. عند الفشل: أعد إنتاجه بأضيق اختبار، أصلح السبب. **3 محاولات كحد أقصى** ثم ارتداد موثّق ومتابعة. لا تترك الشجرة حمراء. كل commit نقطة استئناف. لا تتوقف إلا باكتمال القبول أو بعائق مادي — عندها سلّم ما يعمل وادفع ووثّق.

## 6) البطارية

```bash
cd /home/rh2011/wt/r397-integration
npm run tokens:build && npm run tokens:check
bash scripts/brand/logo-gate.sh && bash scripts/brand/zero-trace.sh
node docs/redesign/r376/copy-lint.mjs --strict && node scripts/verify-parity-export.mjs
bash scripts/check-colors.sh --strict && bash scripts/check-raw-css.sh --strict
bash scripts/check-icons.sh && bash scripts/check-motion-tokens.sh && bash scripts/check-csp-hash.sh
npm run typecheck && npm run lint && npm test
npm --prefix frontend run build && node scripts/check-bundle-size.mjs
bash scripts/gates/stylelint-gate.sh
```

## 7) فخاخ

- `npm run build` من الجذر يهاجر/يبذر — ممنوع.
- Node 26: `EBADENGINE` تحذير لا فشل. لا GPU: T2 قد يسقط T0؛ لا تزوّر.
- Playwright في `~/.cache/ms-playwright`؛ غياب WebKit عائق بيئي يوثّق.
- `frontend/dist` غير متتبع. `docs/` قريب من السقف: لا صور داخله.

## 8) تعريف الانتهاء

- [ ] البندل PASS (`≤878`، يُفضّل ≤874) بلا رفع سقف.
- [ ] البوابات الثماني + typecheck + lint + npm test خضراء.
- [ ] F-001..F-004 مغلقة بدليل (أو عائق موثّق)، وP2 مقاس ومُخفَّض.
- [ ] P4.1–P4.7 منفّذة، P5 بلا فشل، P6 `COVERAGE.md` مكتمل.
- [ ] SCORECARD/EFI/HANDOFF بأرقام مقاسة، الشجرة نظيفة، الفرع مدفوع، والتقرير جاهز.
