# ROUND 1 review — Home `/` (r390 «المهارات الثلاث بالكامل»)

Reviewer: sub-agent B (fresh independent reviewer, no production history; judged only on
pixels, DOM and behaviour of the worktree build). Method: `.agents/skills/oil-ui/
references/reviewer-manual.md` §1 «全新界面与改版评审» (scored, 7 anchors = the veto gate +
the six score rows) + `better-accessibility` (WCAG 2.2 AA). App under review:
`http://localhost:5392/` (vite `--strictPort` on the `wip/r390-B` worktree rebased to
`origin/r390/skills-mastery` @ `0a9d1f8e`), measured at 390/768/1440 (plus 320 for
overflow), light **and** dark, RTL, and the 200 % text-zoom proxy (`html{zoom:2}`).

Evidence: `docs/redesign/r390/EVIDENCE/B-round1/` — `probes/*.json` (raw instrument
runs: `probe-results.json` = marquee/chips/lh/pill/ratio/entrance/rows/overflow/targets,
`probe2` = contrast re-measure with fixed `color(srgb)` parser, `probe3` = box-in-box /
reveal / tally, `probe5` = 768 supplement + login walk), `crops/` (per-demo crops,
entrance frames), `walk/` (UX-walk shots + log). Every number below is instrument- or
pixel-measured; nothing is self-reported. Normal-speed motion feel is **not** fully
graded (verified at discrete scroll steps and frame probes, not a full video pass).

## Quick checklist (tick order = fix order)

- [问题 1] `/` · 1440 (float), all sizes (levels band) — ratio chips render in **three
  grammars**: `.w369-float-a b` «12 / 30» flips to «30 / 12» (visible in the hero),
  `.w369-levels-idx` «المحطة 7 / 20» flips to «20 / 7» (visible in the levels stage),
  `.w369-srail-read` «N / 20 محطة» same pattern — while `.w369-goal-num` /
  `.w369-wallet-num` were fixed with `<bdi dir="ltr">` → one convention (bdi or «من»
  phrasing) on **every** slash ratio.
- [问题 2] `/` · all sizes · both themes — the section pill's dots contradict its label
  across most of the scroll (390 @scrollY 8740: label «القسم 6 من 6» with **2/6** dots;
  1440 near bottom: «القسم 6 من 6» with **4/6**; at the footer the label reads
  «القسم 2 من 6» while the CTA tally says «قرأت 6 من 6») → dots, label and the visible
  band numeral derive from one source and agree at every scrollY.
- [问题 3] `/` · all sizes · both themes — first-visit entrance holds an **opaque brand
  beat 0→~2.0 s** (`div.mdk-splash`, `SPLASH_MIN_VISIBLE_MS = 1750` + 250 ms fade; the
  hero CTA is covered until ≈2.25 s) and replays on **every full load** (introGate R313
  document-lifetime guard) although `LandingPage.tsx` documents «plays once per
  session» → either the beat leaves by ≈1.2 s (B0-11 acceptance) or the acceptance,
  the doc and the code agree on one story.
- [问题 4] `/` · all sizes · both themes — multi-line **body** under the project floor
  remains: 3 hero feature-grid cells (13 px, lh **1.26** < 1.35×fs: «الواجبات
  والاختبارات», «الدرجات ومصفوفة الإتقان», «الجدول والجلسات المباشرة»); display rungs
  also sit below DESIGN.md's own table (h1 lh **1.02** vs D1 1.05) → every multi-line
  Arabic body block ≥ `max(dsLh, 1.35×fs)`.
- [问题 5] `/` · all sizes — demo disclaimers unchanged in total (**8** strings: hero 1,
  today band 2, handoff 1, show carousel 4) → ≤1 honest caption per demo zone.
- [提升 1–5] below (refinement / design / motion all addressed).

## Fix re-verification (claimed fixes — measured, not trusted)

| # | Claimed fix | Re-verification (390/768/1440 · light+dark · RTL · 200 % zoom) | Verdict |
|---|---|---|---|
| B0-1 | marquee pause control (WCAG 2.2.2) | `button.w369-marquee-pause` exists at 390/768/1440 × light/dark (6/6): visible, `focus()` reaches it (native button in tab order), `aria-pressed` false→true on click, `.w369-marquee` `data-paused` true→`animation-play-state: paused` (running→paused→running verified at 1440; 390/768 start paused via the on-screen IO guard and resume on toggle); strip stays `aria-hidden`, control outside it. | **PASS** |
| B0-2 | amber chip contrast ≥ 4.5:1 | `span.w369-chip.w369-chip-amber` «اليوم» / «الإتقان الموثَّق»: **6.99:1** light (fg `rgb(107,71,8)` on `rgb(252,233,206)`), **6.33:1** dark — at 13 px/600. Same pair at 390/768/1440. Other small chips: soft chip 4.99:1 light / 9.59 dark, wallet-note chips 4.99:1, phone-stars 14.41 light / 10.08 dark, today-earn 6.10/9.06 — all ≥ 4.5. (Round-0 fail was 4.00:1.) | **PASS** |
| B0-3 | lh floor `max(dsLh, 1.35×fs)` on multi-line body | The 6 originally flagged blocks pass: `p.w369-lead` hero **1.36** (27.2/20 px @1440) / **1.35** (17.55/13 @390), CTA lead 1.36/1.35, mockup spans ≥1.35. BUT 3 more multi-line body blocks remain at **1.26** (hero 2×2 feature cells, 13 px) and display h1 runs **1.02** (h2 1.12–1.16). shoot.mjs tightLeading lint = 0 (it scopes «正文» only). | **PARTIAL** |
| B0-4 | section pill «القسم N من 6» matches the band numeral | Label↔numeral: **0 mismatches / 51** positions @1440, **1** boundary wobble / 65 @390 (scrollY 4180: label 3, band 04 centre), **0 / 52** @768 — the round-0 one-screen lag is gone. BUT the **dots** disagree with the label over most of the scroll (23–27 drifted positions per size; e.g. «القسم 6 من 6» + 2/6 pips) and the footer state flashes «القسم 2 من 6» beside the 6/6 tally. Acceptance said "label, dots and band number agree at every scroll position". | **PARTIAL** |
| UX-5a | ratio chips «12 / 30» (and «18 / 18») render in correct order in RTL | `.w369-goal-num` «0 / 25»→«25 / 25» and `.w369-wallet-num` «0 / 18»→«18 / 18»: `<bdi dir="ltr">`, visual order correct at 390/768/1440. `.w369-float-a b` «12 / 30» **still bare `<b>`** (index.tsx:629) → visual «30 / 12» @1440 (the hero float card; hidden ≤768). `.w369-levels-idx` «المحطة 7 / 20» → «20 / 7» (crop `w369levels-1440-light.webp`), `.w369-srail-read` same pattern. | **FAIL (2 of 5 spots fixed)** |
| UX-5b | entrance leaves text fully legible quickly | Fresh load 390/1440: `div.mdk-splash` opaque paper (`rgb(251,246,236)`, z 800, full-screen) covers the hero **0→~1.98 s**, fades 250 ms → first legible ≈**2.25 s** (frames `entr-1440-t1200.webp` shows the beat; `entr-1440-t2200.webp` the reveal). The washed 40 %-legible reveal IS gone (h1/lead effective opacity 1.0 at reveal). B0-11 acceptance «≈1.2 s» not met on a full load. | **FAIL as written** (washed-reveal sub-item PASS) |
| UX-5c | demo rows clickable at rest | `button.w369-task` (700×69 @1440): after 1.5 s settle, click toggles `aria-pressed` true→false→true at 390 and 1440. (A click issued during the scroll choreography is still swallowed — same residual as round 0.) | **PASS at rest** |
| B0-5 | box-in-box: hero demo (today/wallet) + levels stage | `.w369-task` rows now `border: 0; background: transparent` (states ride tints) — the 5-in-1 and 3-in-1 nested frames are gone. Remaining framed-in-framed pairs are UI atoms only (icon chips `w369-task-ico`, progress pips, tier chip inside the levels stage, badge-in-button) plus the device mockup's own screen rows. Wallet demo columns un-framed. | **PASS** (atoms/device art only) |
| (bonus) | 200 % text zoom / overflow | `scrollWidth == clientWidth` at 320/390/768/1440 × light/dark × zoom 1/2 (16/16); zero interactive targets < 24 px; login/registration honest; funnel contract test `landing-funnel.test.tsx` 11/11. | PASS |

## 1. Three-second test & candidate check (done first)

480 px thumb (`thumb-hero-480b.webp`) and text-masked thumb (`thumb-masked-480.webp`):
reads as a **2026 Arabic-first university-SaaS landing** — warm paper field, one huge
Arabic display headline with the gold second line + amber hand-swash, a live product
stage carrying academic data («الأحد · 24 نوفمبر», «نقطة إتقان اليوم»), one dark pill
CTA «أنشئ حسابك الجامعي». First glance lands on the headline + product stage; the
primary action is unambiguous. Not a component-library default, not swappable to an
unrelated product without lying about the data. Masked, the composition still carries:
swash curve + card cluster + pill pair. **No veto**: real text legible at 100 % at
390/768/1440 in both themes (h1 15.4:1, lead 5.4:1, nav 15.4:1 — measured), the hero
visual is built (not a placeholder), protagonist + main action are clear in 3 s
(**on the settled frame** — a first-time visitor spends 2.25 s of that budget behind
the brand beat, 问题 3).

## 2. Category & benchmark

Category: institutional-education landing (B2B2C persuasion surface). Top-of-category
heroes pair one statement + one product artifact + one primary CTA — this hero does
exactly that, and the numbered argument below (01–06 bands) is a deliberate, coherent
deviation from the logo-wall/feature-grid default (pricing/stock imagery rightly
absent per the north-star). Density and staging of the product stage match first-tier
genre pages. The masked-test residual: the soft peach/lavender gradient wash is the
one generic-SaaS-flavoured element on the screen.

## 3. Motion (does it move)

- Main action has feedback: CTA hover/press, task rows toggle, «أضف نقطة» advances the
  demo state, level buttons select (aria-pressed) — verified.
- Per-content band entries: the entry recipe is still one (`w369-stage-in`, retuned to
  520 ms; cards settle 320 ms) — the round-0 «every band enters the same way» note
  stands, softened.
- Scroll narrative: the demo panels scrubbing with the story (task list checking
  itself off, mastery emblem stepping through 20 stations) is the page's signature —
  category-best, and the reason the page earns its 8.
- First entrance: brand beat (mark fills, star pops) → hero words rise. Clean per
  beat, but the beat's 2.25 s wall-clock cost is 问题 3.

## 4. Problems (ranked)

**问题 1 — MEDIUM (content consistency / bidi) — ratio chips still in three grammars.**
Route `/`, RTL, all themes. Measured visual order (per-glyph Range reconstruction):
`.w369-float-a b` logical «12 / 30» renders «30 / 12» (1440 hero float card, crop
`hero-1440-light-settled.webp`); `.w369-levels-idx` logical «المحطة 7 / 20» renders
«المحطة 20 / 7» (crop `w369levels-1440-light.webp`); `.w369-srail-read` same bare-`<b>`
pattern (index.tsx:715). Meanwhile `.w369-goal-num` / `.w369-wallet-num` ride
`<bdi dir="ltr">` and the band headers use «من» phrasing («المحطة 7 من 20»). Suspected
cause: the B0-fix batch converted 2 of 5 instances (index.tsx:805, 1240) and missed
629/715/1409. Acceptance: one convention everywhere (either all `<bdi dir="ltr">` or
all «من» phrasing — the page already uses both).

**问题 2 — MEDIUM (state contradiction) — the section pill's dots vs its label.**
Route `/`, all sizes, both themes. The label runs on `useActiveSection` («القسم N»)
while the pips run on `useScrollProgress` (index.tsx:274–288) — two sources, drifting
over the whole page (probe: 27/65 drifted positions @390, 28/51 @1440, 23/52 @768; at
the footer the label even reads «القسم 2 من 6» next to the «قرأت 6 من 6» tally).
Suspected cause: same component kept two progress models after B0-4's label fix.
Acceptance: dots + label + band numeral agree at every scrollY (this was the B0-4
acceptance as written).

**问题 3 — MEDIUM (first impression vs the task's 3-second budget) — entrance beat
replays and blocks the CTA.** Route `/`, fresh full load, 390 and 1440, both themes.
`div.mdk-splash` paints the full viewport opaque from first paint to ≈1.98 s
(`SPLASH_MIN_VISIBLE_MS = 1750` + `EXIT_FALLBACK_MS = 240`), so the hero and its CTA
are unreachable for ≈2.25 s; `introGate.ts` (R313) replays the beat on **every full
page load** while `LandingPage.tsx` documents «plays once per session» — doc and code
disagree. Suspected cause: the R313 parity decision outlived its documentation, and
B0-11's «≈1.2 s» acceptance was never re-cut for the beat. Acceptance: content
legible ≤1.2 s (beat ≤ ~0.8 s or revealed under it) **or** the acceptance/docs/state
tell one story and the funnel test measures the visitor's actual 3 s.

**问题 4 — LOW-MEDIUM (typography contract) — body lh floor still breached.**
Route `/`, all sizes. Three hero feature-grid cells wrap to 2 lines at 13 px, lh 1.26
(< 1.35×fs floor); display h1 runs lh 1.02 (below DESIGN.md's own D1 = 1.05). The 6
round-0 blocks are fixed (measured above). Suspected cause: the fix batch keyed on the
shoot.mjs «正文» lint, which never covered the feature cells. Acceptance: the sweep in
this report reaches 0 for body; display rungs ≥ DESIGN.md table.

**问题 5 — LOW (subtraction) — disclaimer count unchanged.** Route `/`: 8 strings
(same total as round 0). Distribution is tighter (hero 1 ✓, handoff 1 ✓) but the show
carousel carries 4 («نموذج توضيحي» per slide + mini-notes) and one numbered band
carries 2 (a «نموذج توضيحي» chip + a «نموذج تفاعلي…» note). Acceptance: ≤1 caption per
demo zone.

## 5. Improvements (精致度 / 设计感 / 动效)

**提升 1 (精致度) — one ratio grammar would remove the page's roughest 200 % moment.**
At 200 % zoom the flipped «30 / 12» / «20 / 7» are the only elements where numbers
disagree with their captions; target: single convention (see 问题 1).

**提升 2 (精致度) — hero feature-grid rows.** Still non-interactive rows dressed with
icons + rules (the round-0 提升 5); at 390 they read as a 4-row link farm under the
CTA. Target: real anchors to the matching bands, or plain text without link dressing.

**提升 3 (设计感) — the gradient wash.** The masked test shows the composition rides
the swash + card cluster; the peach/lavender mesh gradient behind them is the one
generic-SaaS element. Target: let the warm paper + drawn plates carry the field.

**提升 4 (动效) — band entries.** One entry recipe (`w369-stage-in` 520 ms) for every
band; the scrub choreography is the signature but the first reveal of each demo card
could deal in (the retune's 320 ms card settle is the right family). Target: ≥2 bands
with their own entry.

**提升 5 (动效/UX) — swallowed clicks during choreography.** A task-row click issued
while the scroll story is mid-flight is still dropped (reproduced once in the first
walk pass; reliable at rest). Target: queue or accept input during scrub.

## 6. UX walk — visitor → sign-up (fresh, 390 first, then 1440)

1. **Land `/`** (first-time context): brand beat 0→2.25 s (问题 3), then hero.
2. **3-second comprehension**: headline «جامعة تعمل في نظام واحد» + product stage +
   CTA read as "university platform, one system" ✓ (mobile shot `hero-390-light-settled.webp`).
3. **Primary action**: «أنشئ حسابك الجامعي» is **above the fold without scrolling at
   390** (box 269×44 at y=259) and at 1440 (274×54) ✓. Funnel contract: `landing-funnel.test.tsx` 11/11 (5 register CTAs + 5 login affordances) ✓.
4. **Tap CTA → `/auth/register`** ✓. Step 1 «من أنت؟» role picker ([01] طالب / [02]
   عضو هيئة تدريس) + stepper «1 نوع الحساب → 2 البيانات» + «لديك حساب بالفعل؟ تسجيل
   الدخول» ✓.
5. **Pick role → step 2 «البيانات»**: name/email/password (password strength meter
   «قوية») + «اختر المؤسسة / الكلّيّة / القسم» selects. Empty submit → clear Arabic
   field errors («مطلوب» ×2, «اختر المؤسسة…») — honest, no false success ✓. (Sign-up
   completion needs institution data from the API — not exercised further; no
   destructive flows.)
6. **Login path**: «تسجيل الدخول» → `/auth` at both widths ✓. Wrong credentials →
   «البريد الإلكتروني أو كلمة المرور غير صحيحة» (role=alert) at 390 and 1440 ✓ —
   honest error, no data loss, form state kept.

Friction recorded:
- F1 (问题 3): the 2.25 s beat spends most of the visitor's 3-second budget before
  comprehension can start.
- F2: the register role cards use Latin `[01]`/`[02]` bracket indices in an Arabic UI,
  and the login identifier field is `type="text"` with an English placeholder
  `example@email.com` (the field accepts email **or** student number — type=text is
  right, the placeholder voice is not).
- F3: «نسيت كلمة المرور؟» renders amber `rgb(168, 98, 10)` — the identity reserves
  royal `#2540D9`/`#8AA0FF` for links (B0-12 not fully cleared).
- F4: at 390 the nav's «تسجيل الدخول» lives inside the collapsed menu (DOM-present
  while hidden) — a scripted click there is silently swallowed; real users route via
  the in-card link (works).
- F5: one task-row click during the scroll choreography was swallowed (提升 5).

## 7. Deviations vs ULARA identity (boundary checklist)

| # | Observation | Where | Verdict |
|---|---|---|---|
| D1 | `NORTH-STAR/home.md` says "Primary action: the amber pill «إنشاء حساب»"; the implemented primary is an ink/cream pill and the amber signal sits on the headline line + tally digit («قرأت 6 من 6») | `/` hero + CTA band | deviation vs the round's own north-star — recolour the CTA or amend the north-star |
| D2 | Amber/gold link «نسيت كلمة المرور؟» (links = royal) + English placeholder | `/auth` (walk) | deviation (B0-12 residual) |
| D3 | Latin `[01]`/`[02]` bracket indices in Arabic role cards | `/auth/register` (walk) | minor voice deviation (B0-12 residual) |
| — | Warm paper `rgb(251,246,236)`, ink `rgb(30,26,60)`, gold-ink headline second line + amber swash (the one signal), 22 px-family radii, pill buttons, duotone Lucide glyphs, academic calm (no game vocabulary), Arabic-first RTL | `/` | **compliant** |
| — | Mascot only in empty/error states; honest demo copy («عرض توضيحي للواجهة — لا يعرض بيانات طالب حقيقي») | `/` | **compliant** (count in 问题 5) |
| — | Dark parity: full — cream-on-navy headline, gold line retained, mockups re-toned (`dark-thumb-720.webp`) | `/` | **compliant** |

## 保留 (don't sand these flat)

- **The scroll-driven demo choreography** — the task list checking itself off and the
  mastery emblem stepping through 20 stations as the story advances: the page's
  signature and genre-best.
- **Ink typography as the graphic** — the heavy Baloo display line pair with the gold
  second line + hand-swash, and the night CTA band as the arrival moment.

## Score

**8 / 10.** Against the seven anchors: **no veto** (text legible 100 % at all tested
sizes/themes, hero visual built, not a name-swap, protagonist + action clear in 3 s on
the settled frame); not 9 (state contradictions and contract residuals remain — 问题
1–4 are exactly the «若干中等问题» of the 8 anchor, and "细节都成立" is not yet true);
not 7 (no wrong-turn/data-loss, no model-default skeleton, hero visual is at
first-tier genre level, the 3-second test reads 2026-specific); clearly above 5–6
(flows work end to end).

**To reach 9** (from 精致度/设计感/动效, not "add a state"): (1) one ratio grammar
everywhere (问题 1 — the visible «30 / 12»/«20 / 7» flips are the page's most obvious
rough edge at 200 %); (2) one progress source for the pill so dots/label/numeral never
contradict (问题 2); (3) one coherent entrance story — beat ≤ ~0.8 s or acceptance
re-cut + docs aligned (问题 3); then (4) the feature-cell lh floor + disclaimer
consolidation (问题 4–5). Motion would still want ≥2 bands with their own entry (提升 4).
No rework/rebuild is indicated anywhere.