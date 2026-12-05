# r390 SKILLS-USED — one row per skill × page family

Columns: family | skill/tool | what was run | output file | what was fixed because of it.
A skill row with no output is a skill NOT used. Evidence lives in `REPORTS/`, `REVIEWS/`, `EVIDENCE/`.

| family | skill/tool | what was run | output | fixed |
|---|---|---|---|---|
| home | oil-ui · light-path | six lines written BEFORE building (light-path §1) | `NORTH-STAR/home.md` | direction locked: one calm numbered argument, hero=product stage, amber CTA protagonist |
| home | oil-ui · shoot.mjs evidence loop | shoot at 1440/390, light+dark, settle-step for the intro gate; report.json lint read every run | `/tmp/r390-shots/home-before2`, `home-fix1`, `home-dark` | tightLeading ×6 (lh 1.26→Arabic floor), contrast ×3 (gold-ink 4.00:1→theme-safe ink), over-boxing ×2 (task/reward rows un-boxed), stuck-transparent checked (1200ms reveal safety net) |
| home | oil-ui · visual-review.md | dispatch for the independent review round (fresh reviewer, no production history) | `REVIEWS/BASELINE-home.md` (round 0, sub-agent B) + reviewer round 1 pending | see REVIEWS/ |
| home | better-interface | ranked cross-domain report, before/after | `REPORTS/home-better-interface.md` | findings #1 fixed in slice 1; #2/#3 tracked in the pass |
| home | better-typography | Arabic lh floor max(dsLh,1.35×fs) audit on lead/step/fine copy | same report + r369.css diff | 3 seats floored |
| home | better-colors | measured chip/reward-cost pairings vs AA (both themes) | r369.css diff + shoot lint both themes | gold-ink→warning-ink (theme-safe pair) |
| home | better-ui | box-in-box audit of the hero demo card (today/wallet) | r369.css diff | task/reward rows → space grouping, tint states |
| home | oil-motion-effect | SKILL.md + cheap-defaults table read; `motion_check.mjs --audit` desktop+mobile | `/tmp/r390-motion/home-{desktop,mobile}` | pending — audit in flight |
| home | ui-ux-pro-max | search.py design-system + ux/chart domains (hero pattern, CTA guidance) | `UIUXPRO-NOTES.md` | pending — pass queued |
| public-about | oil-ui · shoot.mjs | shoot 1440+390 evidence loop | `REPORTS/public-about-better-interface.md` | clean before/after — recorded |
| public-help | oil-ui · shoot.mjs | shoot 1440+390 | `REPORTS/public-help-better-interface.md` | clean before/after (R320 heading outline preserved) |
| public-contact | oil-ui · shoot.mjs | shoot 1440+390 | `REPORTS/public-contact-better-interface.md` | clean; form state walk queued to the state-machine batch |
| public-app | oil-ui · shoot.mjs | shoot 1440+390 | `REPORTS/public-app-better-interface.md` | clean before/after |
| public-legal | oil-ui · shoot.mjs | shoot /legal/privacy representative | `REPORTS/public-legal-better-interface.md` | clean; r321 nine-link contract untouched |
| public-colleges | oil-ui · shoot.mjs + better-typography | lint smallText ×10 measured → art type recalibrated to the fluid root | `REPORTS/public-colleges-better-interface.md` | 8.75/5.17/4.58px → ≥11px; Arabic letter-spacing 0.01em→0 |
| public-colleges | better-accessibility | tiny-text floor (WCAG readable text) | same | floor enforced at base (phone override retired) |
| public-campus | better-accessibility | console "Heading order invalid" measured → h3→h2 (SurfaceShowcase campus-only) | `REPORTS/public-campus-better-interface.md` | heading order valid |
| public-campus | better-ui | boxedGroups ×3 measured → 6 inner row classes un-boxed | same | box-in-box 0 |
| public-capabilities | oil-ui · shoot.mjs | shoot 1440+390 | `REPORTS/public-capabilities-better-interface.md` | clean before/after |
| public-vision | better-ui | portal card 12 boxed pills → quiet row actions | `REPORTS/public-vision-better-interface.md` | boxedGroups 1→0 |
| public-competitions | better-ui | same portal-gate pairing | `REPORTS/public-competitions-better-interface.md` | boxedGroups 1→0 |
| auth | better-ui | register card 3 boxed blocks → tinted rows + callout | `REPORTS/auth-better-interface.md` | boxedGroups clean |
| auth | better-colors | amber link measured → text-safe link ink (computed rgb(30,26,60)) | same | amber back to its one-signal role |
| auth | better-writing | `example@email.com` ×4 → `name@university.ly` | same | placeholder matches house market/style |
| error-pages | oil-ui · shoot.mjs | /404 + /maintenance shoots | `REPORTS/error-pages-better-interface.md` | clean before/after (mascot only in error states) |
| public-* | ui-ux-pro-max | design-system + ux queries (hero/CTA/touch/heading rules adopted; purple palette rejected) | `UIUXPRO-NOTES.md` | adopted table written |
| home | better-interface (after) | re-run of every flagged domain post-fix | `REPORTS/home-better-interface.md` | see "After" section (reviewer round 1 pending) |

## public pages — sweep slice (2026-12-04, container bootstrap)

| skill | what was run | output | fixed because of it |
|---|---|---|---|
| `oil-ui` (`shoot.mjs`) | 12 public routes × desktop+mobile, `--wait 2200` | `EVIDENCE/public-sweep-2026-12-04.md`, shots in `/tmp/routes*`, `/tmp/fix*` | display leading 1.06→1.12, underline moved inside the line box, orphaned Arabic comma, and the public reading chip retired at ≤700 (it covered `/contact`'s first paragraph) |
| `oil-motion-effect` | `motion_check.mjs` re-run on `/` | `MOTION-COVERAGE.md` | 6 findings → 3, each classified (1 accepted product story, 1 autofill false positive, 1 environment frame budget) |
| `better-typography` | applied by hand to the wrapped display titles + Arabic comma behaviour | this file + sweep doc | the three typographic fixes above |
| `ui-ux-pro-max` | consulted earlier for the family; no new query this slice | `UIUXPRO-NOTES.md` | — |

## r395 — data-viz language lane (lead)

| family | skill/tool | what was run | output | fixed |
|---|---|---|---|---|
| data-viz (r395) | ui-ux-pro-max | search.py --domain chart (CB-safe palette, direct labelling, KPI targets) + --domain product --rtl all (no match, recorded) | `UIUXPRO-NOTES.md` r395 additions | gauge/red-green-gradient rejections recorded; sr-table contract reinforced |
| data-viz (r395) | better-interface (applied judgement, report pending per-family AFTER rounds) | ranked new-primitive design decisions (direct labels over legends, shape-holding states) | `docs/redesign/r395/CHART-LANGUAGE.md` | — |
| data-viz (r395) | state-machine + break | ChartState: loading/empty/error × 0 rows / 200 rows / error / slow network covered by unit tests | `frontend/tests/unit/Charts-r395-language.test.tsx` (8/8) | degenerate zero-sum donut pinned; retry outside role="img" pinned |
