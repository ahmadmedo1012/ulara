# r390 HANDOFF — «المهارات الثلاث بالكامل» (three skills, fully applied)

Branch `r390/skills-mastery` (off origin/main `9bb370c0`). Integration: lead
pushes FF to main at milestones M1–M6. Skills live in `.agents/skills/`
(oil-ui v0.34.11 @3f16d88, oil-motion-effect same, 16 jakubkrehel skills
v1.23.0 @672ae44, ui-ux-pro-max v2.15.0 @eceaaca) — see
`docs/engineering/AGENT-SKILLS-REGISTRY.md` §6 for the authority order.

## Lanes (disjoint files)
- **Lead:** home + public pages (about/help/contact/app/legal/colleges/campus/
  capabilities/vision/competitions/auth/404/maintenance), tokens + shared CSS
  (sole editor of `shared/design-tokens.json`), skills install (done), registry,
  DESIGN.md, `/__design`, integration + milestones.
- **Sub-agent A (PRODUCER):** teacher + student + admin + quality + owner +
  institution families + shell + data-viz. Own worktree off r390/skills-mastery.
- **Sub-agent B (REVIEWER):** never edits product code; reviews A's and lead's
  families per `oil-ui/references/visual-review.md` + `ux-review.md`, runs
  `interface-review` on the branch diff, `better-accessibility` audits,
  `break` stress pages, browser re-verification. Files defects here.

## Cross-lane requests

### Defects from B (round 1)

Round-1 scored review of home `/` (8/10) + fresh visitor→sign-up UX walk; full report
`docs/redesign/r390/REVIEWS/ROUND1-home.md`, measured evidence in
`docs/redesign/r390/EVIDENCE/B-round1/` (probe JSONs + crops). Re-verification of the
round-0 fix list: B0-1 marquee pause **PASS**, B0-2 chip contrast **PASS** (4.00→6.99:1
light / 6.33 dark), B0-5 box-in-box **PASS** (rows unboxed), B0-3 **PARTIAL**, B0-4
**PARTIAL**, ratio-bidi item **FAIL (2 of 5 spots)**, entrance item **FAIL as written**.

| # | Sev | Where (route · size · theme) | Defect | Suspected cause | Acceptance |
|---|---|---|---|---|---|
| B1-1 | MEDIUM | `/` · 1440 (hero float) + all sizes (levels band) · both | ratio chips in three grammars: `.w369-float-a b` «12 / 30» flips to «30 / 12» (index.tsx:629), `.w369-levels-idx` «المحطة 7 / 20» flips to «20 / 7» (:1409), `.w369-srail-read` «N / 20 محطة» (:715); goal/wallet were fixed with `<bdi dir="ltr">` and headers use «من» | B0 batch converted 2 of 5 instances | one convention (bdi or «من») on every slash ratio |
| B1-2 | MEDIUM | `/` · 390/768/1440 · both | section pill dots contradict the label most of the scroll («القسم 6 من 6» + 2/6 pips @390/8740; «القسم 2 من 6» at footer beside the «قرأت 6 من 6» tally) | two sources in `w369-jar`: pips = `useScrollProgress`, label = `useActiveSection` (index.tsx:274–288) | dots + label + band numeral agree at every scrollY |
| B1-3 | MEDIUM | `/` · all · both (full loads) | entrance: opaque `div.mdk-splash` 0→~1.98 s + 250 ms fade covers hero/CTA ≈2.25 s every full load (introGate R313 replay) while LandingPage.tsx documents «once per session»; B0-11's ≈1.2 s acceptance unmet | `SPLASH_MIN_VISIBLE_MS = 1750` + doc/code divergence | content legible ≤1.2 s (beat shortened or revealed under), and doc/code/acceptance tell one story |
| B1-4 | LOW-MED | `/` · all · both | multi-line body lh floor still breached: 3 hero feature-grid cells 13 px at lh 1.26 (< 1.35×fs); display h1 lh 1.02 below DESIGN.md D1 1.05 | fix batch keyed on the shoot.mjs «正文» lint (scoped to body prose) | all multi-line Arabic body ≥ `max(dsLh, 1.35×fs)`; display ≥ DESIGN.md table |
| B1-5 | LOW | `/` · all | demo disclaimers unchanged in total: 8 strings (hero 1, today band 2, handoff 1, show carousel 4) | per-slide captions + one band carrying chip+note | ≤1 honest caption per demo zone |
| B1-6 | LOW | `/` · all | north-star mismatch: `NORTH-STAR/home.md` says «the amber pill «إنشاء حساب»» is the primary action; implemented CTAs are ink/cream pills, amber sits on headline + «قرأت 6» digit | north-star written as aspiration, implementation went ink-CTA | recolour the primary to the amber signal or amend the north-star (one story) |
| B1-7 | LOW | `/auth`, `/auth/register` · all (UX-walk, outside home scope) | B0-12 not fully cleared: «نسيت كلمة المرور؟» renders amber `rgb(168,98,10)` (links = royal), English placeholder `example@email.com`, Latin `[01]`/`[02]` bracket indices in Arabic role cards | per-page copy without identity/numeral convention | royal link colour; Arabic placeholder; one numeral system |

Score home **8/10** (round 0: 8). Verified clean on `/`: no horizontal overflow
320–1440 @200 % zoom light+dark (16/16), zero targets <24 px, dark parity full,
marquee pause control works (aria-pressed + real pause), task rows toggle at rest,
login/registration errors honest («البريد الإلكتروني أو كلمة المرور غير صحيحة»),
funnel contract `landing-funnel.test.tsx` 11/11.

### Defects from B (round 0)

Baseline review of the pre-r390 tree (worktree `wip/r390-B`, measured evidence in
`docs/redesign/r390/EVIDENCE/B-round0/`; full reports in `docs/redesign/r390/REVIEWS/BASELINE-*.md`).
Severity = user impact; route/size/theme + suspected cause on every row.

| # | Sev | Where (route · size · theme) | Defect | Suspected cause | Acceptance |
|---|---|---|---|---|---|
| B0-1 | MEDIUM | `/` · all · both | Features marquee `.w369-marquee-track` loops (6 s) with no pause control — WCAG 2.2.2 (A) | ticker band built without pause affordance | visible pause/stop, or strip static |
| B0-2 | MEDIUM | `/` · all · both | `span.w369-chip.w369-chip-amber` 14 px text at 4.00:1 («اليوم», «الإتقان الموثَّق») — WCAG 1.4.3 | amber-chip text/surface pair | ≥4.5:1 at rendered size (section-scoped var) |
| B0-3 | MEDIUM | `/` · all · both | 6 multi-line blocks at line-height 1.26 (`p.w369-lead`, mockup spans) | line-height not using the `max(dsLh, 1.35×fs)` floor | lint «行高过紧» = 0 |
| B0-4 | MEDIUM | `/` · all | Scroll pill «القسم N من 6» lags the band numerals (band «02» on screen, label «القسم 1»; flips at scrollY≈7000) | indicator thresholds on different offsets than `w369-band` numerals | label/dots/band numeral agree at every scrollY |
| B0-5 | LOW-MED | `/` · all | 8 demo-disclaimer strings («نموذج توضيحي» ×6 + 2) and box-in-box demo groups (`w369-today` 5 nested frames, `w369-wallet` 3) | per-demo captions added ad hoc; frames nested | ≤1 caption per demo zone; no frame-in-frame |
| B0-6 | MEDIUM | `/teacher/dashboard` · 1440+390 · both | KPI «1 بحاجة تقييم» (link→`/teacher/assignments`) contradicts queue «لا انتظار» and target page «0 تسليمات بانتظار درجتك» — user sent to empty screen | KPI counts assignments-need-attention, queue counts submissions; grading wording for both | clicking the 1 lands on a list containing the 1 |
| B0-7 | MEDIUM | `/teacher/dashboard` · **390 @200 % zoom** | horizontal scroll (scrollW 456>390) | closed off-canvas `nav.sidebar` (640 px @left:390) + `a.skip-link` in scrollWidth | scrollWidth==clientWidth at 390 @200 % |
| B0-8 | MEDIUM | `/teacher/dashboard`, `/teacher/assignments` · all | `span.hr-chip` shows «1 •» / bare «•»; meaning «عنصر يحتاج متابعة» is sr-only — colour-alone | compact counter dropped into bare page-actions slot | visible label or icon+text |
| B0-9 | LOW-MED | teacher family · all | raw Latin in Arabic UI: `span.sg-label` «PENDING», `span.sidebar-role-code` «FAC» | enum values rendered raw | Arabic job vocabulary (or explicit bdi) |
| B0-10 | LOW | `/teacher/assignments` · all | date «2026/12/11» vs «4 ديسمبر» elsewhere; slash ratios bidi-inconsistent (`<b>12 / 30</b>` dir:rtl flips, `.w369-wallet-num` dir:ltr) | no shared date/ratio convention | one date + one ratio convention family-wide |
| B0-11 | LOW | `/`, `/auth` · all | entrance: preloader scrim + entrance fade leaves text ~40 % legible at t≈1.2 s (settles ~2–4 s) | two overlapping fades | settled legibility ≈1.2 s |
| B0-12 | LOW | `/auth` · all | amber link «نسيت كلمة المرور؟» (identity reserves royal for links); English placeholder `example@email.com`; `/auth/register` mixes Arabic-Indic «٢ البيانات» with Latin «[01]» | per-page copy without identity/numeral convention | royal link colour; Arabic placeholder; one numeral system |

Scores: home **8/10**, teacher dashboard **7/10** (B0-6 is the wrong-turn issue);
walks in `REVIEWS/BASELINE-ux-walks.md`. Verified clean on both families: no horizontal
overflow 320–1440 light+dark (except B0-7 at 200 % zoom), all focus stops have visible
rings, zero targets <24 px, reduced-motion fully guarded, dark parity full, onboarding
dialog a11y mechanics pass.

## Never touch
the archived look branch, tags, releases, `backend/**`, `.github/workflows/**`,
`backend/r388-excellence`, `backup/pre-r388-2026-12-02`.
