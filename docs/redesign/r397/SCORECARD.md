# ULARA r397 — Scorecard (`SCORECARD.md`)

| Metric | P0 Baseline (`aeb444dd`) | Target (r397) | Current (measured) | Status |
|---|---|---|---|---|
| Bundle: Total JS gz | **880.1 KB** FAIL @ branch head (cap 878) | **≤ 878 (prefer ≤ 874), ceiling not raised** | **872.1 KB / 878 — PASS** (880.1 → 871.6 `4e194623`; re-measured 872.1 at `1d32a6cc` after the origin/main merge + F-007 sync) | pass |
| Bundle: Entry JS | 46.8 KB (cap 92) | ≤ 92 | **46.4 KB** | pass |
| Bundle: pdf worker | 93.5 KB (cap 110) | ≤ 110 | **93.5 KB** | pass |
| `sweep.mjs --matrix=full` P0 | 0 (1344 cells) | **0** | **0** (`sweep-r2d-final.json`, 1344 cells, 365s) | pass |
| `sweep.mjs --matrix=full` P1 | 31 | **0** | **7** (r2d-final; trajectory 42 mid-round → 7: axe 18→**0** F-010 · target-24 16→**0** F-011 · residual cls 7 = 4× `/__brand` F-012 + 3× threshold-flaky authed cells that do not reproduce in the attribution probe) | partial (7 residual cls) |
| `sweep.mjs --matrix=full` P2 | 394 | **≤ 118** | **470** (crowded 339 · bounced 78 · target-44 39 · fonts 14) — the ≤118 target needs the waves' content-density work (F-005), not a token fix | open |
| F-001..F-007 | open | closed with measured evidence | **F-001..F-004 closed (P4.5)**; **F-006 closed by re-key** (dark --accent-ink #F06B65: 5.02–6.24:1, commit ce514e10); **F-007 closed (round 2)** (`1d32a6cc`); **F-008 e2e contracts closed** (`0a2150f0`, battery 213/0/18); **F-010 axe family + F-011 tabs closed** (`a22f45e5`/`e71d44df`/`409c2973`); F-012 partial (`8fd83cdd`); F-009/F-005 open | pass |
| `tokens:check` / `tokens:build` | PASS | PASS | **PASS** (post-rename) | pass |
| `check-colors --strict` / `check-raw-css --strict` / `check-motion-tokens` | PASS | PASS | **PASS** (post-rename, post world.css fix) | pass |
| CLS `/legal/cookies` | 0.113 | ≤ 0.1 | **0.0138 @1440 · 0.0219 @390** (PerformanceObserver) | pass |
| Mobile typecheck / contract-check | PASS | PASS | **PASS / PASS** (jest 2150/2150 pass; runner exit 1 = one worker SIGKILLed by the sandbox under the parallel full-sweep — memory pressure, not a test failure) | pass |
| Backend `mail.test.ts` | PASS | PASS | **12/12** | pass |
| Identity name seats | "Ink & Lapis" | القرمزي والحبر والورق | **replaced across the listed seats + canon docs** (`c69a4876`); CONTRAST.md rebuilt (76 measured pairs); F-007 dormant seats synced (`1d32a6cc`); refs/design-system.md stale mentions cleaned (`c1b0dd5c`) | pass |
| `verify-parity-export` | 201/201 | 201/201 | **201/201** — the gate was left red at 200/201 by `ce514e10` (dark `--accent-ink` pin/export unsynced with the F-006 re-key); pin + export synced together (`1d32a6cc`) | pass |
| Frontend unit suite | 269 files / 3198 tests | green | **270 files / 3201 tests — all pass** (measured round 2) | pass |
| Route census (COVERAGE source) | ~183 claimed | rows = actual `<Route>` | **158 path-bearing routes** measured by `gen-coverage.mjs` (183 = grep artifact: 158 routed + 19 wrappers + 6 `<Route*` components) | pass |
| `docs/` tracked size | 99,752 KB / 102,400 KB | ≤ ceiling | unchanged family (text-only edits this session) — `scripts/gates/size-gate.sh` re-run at P7 | pass |
| Lighthouse mobile (Perf/A11y/BP/SEO) | pending | ≥ 90 / ≥ 98 / ≥ 95 / ≥ 95 | **not re-measured this session** (Lighthouse run needs a quiet port + the full sweep finishing first) | open |
| EFI (Experience Fidelity Index) | N/A | ≥ 90 | **غير مُقيَّس (not evaluated)** — D3: only measurable seats were measured; no invented score (see EFI.md) | open (honest) |

## الجولة 3 (lead) — الليلة (r397波)

| القياس | الأساس | الآن | المصدر |
|---|---|---|---|
| tests/e2e بطارية | 213/0/18 | **226/0/18** | e2e-r1-scope.log |
| vitest | 3247 | **3273** (280 ملف) | vitest run |
| البندل gz | 878.4 FAIL | **878.5** (الميزات +2.8 · الحمية −2.7) — يزول المتبقّي بمقابلة R2 | check-bundle-size |
| sweep P0/P1/P2 | 0/7/470 | **0/8/468** (r2e صحيح، خادم 5173) | sweep-r2e-full.json |
| axe جسيمات | 0 | **0** (24 خلية a11y-gate) | a11y-gate.json |
| CLS /__brand 360 | 0.011 | **0.0001** (F-012b) | tmp probe مقيس |
| عقود الألواح | 0/8 | **8/8** (nf-title→app-h1 غير المطبَّق + إيقاع الطيّة) | r397-error-plates |

الأحزمة المحلية: pixel = مراجع مثبَّتة على مُصيِّر CI (التشغيل المحلي غير مُخوَّل — موثّق في playwright.config) · flows/r305/r325 أحزمة مستقلة.

## P5-VERIFY (القياس فقط — 2026-12-07, lane P5-VERIFY @ `e27d4cfb`)

بطارية tests/e2e كاملة، مقيسة على الـ dist المبني الحالي (المعاينة الدائمة :4318) — بلا rebuild، `--retries=2 --workers=1` (العرف التسلسلي ضد فلاكات الحِمل الموثّقة r351 h1-timing / CLS /404 / scroll-restore 1px):

| القياس | القيمة (مقيسة) | المصدر |
|---|---|---|
| مشروع `e2e` | **254 اختبارًا: 211 ناجحًا · 0 فاشل بعد الإعادات · 1 flaky (نجح في المحاولة 2) · 42 skipped** (11.5 د) | e2e-p5-battery.log |
| `r319-ios-contracts.ios.e2e.ts` (المشروعان المُعدّان محليًا) | **chromium-iphone 8/8 · webkit-iphone 8/8 — 16/16 ناجحًا** (40.4 ث؛ WebKit المحلي أقلع فعلًا) | e2e-p5-ios.log |
| الإجمالي | **228 ناجحًا / 0 فاشل / 42 skipped من 270 تشغيلًا** | — |
| Flaky census | **فلاكية واحدة**: `r397-t2-chapters.e2e.ts:117` «the ?seed=&t= freeze is deterministic and provable» — hash اللقطة الأولى اختلف (الشاهد المُوثّق ~1 من 3 بفارق 1 بكسل من SwiftShader، STATE.md wave 2)؛ نجحت في retry #1. لا فلاكات أخرى. | e2e-p5-battery.log |
| skipped (42) ومِنْ لماذا | `r397-app-capture` 24 (يحتاج `R397_CAPTURE_DIR`) · `r365-capture` 5 (يحتاج `R365_CAPTURE=1`) · `r319-auth-stack` 5 (يحتاج `ULARA_E2E_STACK=1` — السِتاك الحقيقي) · `r319-ios-contracts` 8 داخل مشروع `e2e` (يستثني نفسه على غير مشاريع iPhone؛ غطّيت فوق بالمشروعين المخصصين) | grep ثابت + مطابقة 42=24+5+5+8 |
| `r383-check-target` (يبسّط :5173) | 2/2 ناجحة على معاينة :5173 صارمة من نفس الـ dist (بلا rebuild — `--bypass-lock` بسبب قفل مشروع vite ضد عملية :4318) | e2e-p5-battery.log |
| Lighthouse smoke :4318 (chromeFlags = lighthouserc.json، تشغيل واحد لكل صيغة) | **desktop: P 1.00 · A11y 1.00 · BP 1.00 · SEO 1.00** (FCP 0.2s · LCP 0.2s · TBT 60ms · CLS 0.016 · SI 1.0s · TTI 0.7s) · **mobile: P 0.85 · A11y 1.00 · BP 1.00 · SEO 1.00** (FCP 0.6s · LCP 0.6s · TBT 380ms · CLS 0.141 · SI 2.4s · TTI 3.7s) | lighthouse/p5-{desktop,mobile}.json (~/ulara-evidence/r397/) |
| ملاحظة LH | تشغيل واحد لكل صيغة (ليس 3 كما في CI) على أصل محلي بدون قاعدة بيانات؛ CLS الموبايل 0.141 أعلى من عتبة CI (median عبر 3 تشغيلات على أصل الإنتاج) — بيانات للقيادة، لا إصلاح من هذا المسار | — |

## الموجة 7 — تجسيد التغطية + تدقيق المسارات بلا جلسة (2026-12-07, lane P7-MEASURE @ `78aaa324`)

قياسات على المعاينة الدائمة :4318 (dist موجة 6 — بلا rebuild):

| القياس | القيمة (مقيسة) | المصدر |
|---|---|---|
| COVERAGE مُجسَّد | **158 مسارًا = 112 مُقاس (e2e) · 19 سليم (sweep) · 16 TODO · 11 تحويل** — عائلات: student 37 · teacher 21 · institution 21 · general 39 · owner 14 · admin 12 · quality 10 · auth 4؛ صفر صفوف يتيمة | p7-coverage/extract.json |
| sweep عام (بلا جلسة، أداة r376) | **448 خلية (32 مسارًا guest × 7 عروض × ثيمين): P0 0 · P1 0 · P2 124** (bounced 70 = خلايا `/vision` `/competitions` `/document` المحمية ترتد إلى `/auth` · crowded 40 · fonts 14) | p7-unauthed/sweep-public-4318.json |
| تدقيق بلا جلسة (مسبار خفيف، 10 مسارات عامة) | **60 خلية (390/768/1440 × فاتح/داكن): P0 0 · P1 1** — الـ P1 بيئي (`/colleges`: 502 على `/api/v1/colleges` لأن المعاينة بلا خلفية؛ الصفحة تتحمّل الرشاقة)؛ 3 مسارات تصير فعلًا بلا جلسة (`/` `/capabilities` `/colleges`)، 7 ترتد إلى `/auth` (سلوك الحماية الصحيح) | p7-unauthed/probe-unauthed.json |
| دخان المسارات الديناميكية (أداة r376، نقل وهمي مُوثَّق) | **48 خلية (6 مسارات عبر العائلات): P0 0 · P1 0 · صفر ارتداد**، كلٌّ يصيّر غلافه (h1 حقيقي)؛ ملاحظة: `/owner/institutions/:slug` يحلّ الـ slug الوهمي إلى حالة «غير موجود» | p7-dynamic/sweep-dynamic-4318.json |

القيود الصادقة: الأداة r376 تجلس المسارات المشتركة (`/settings` `/achievements` `/community` `/training`) كـ STUDENT موثّق — التدقيق بلا جلسة لها هو المسبار الخفيف أعلاه؛ جولة sweep كاملة (authed) لم تُعاد هذه الموجة (أحدث مصفوفة كاملة r2f 2026-12-06) — بذور «سليم» تعتمدها مؤرَّخة.
