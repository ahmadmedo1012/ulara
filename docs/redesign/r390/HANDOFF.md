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
`heron-identity`, tags, releases, `backend/**`, `.github/workflows/**`,
`backend/r388-excellence`, `backup/pre-r388-2026-12-02`.
