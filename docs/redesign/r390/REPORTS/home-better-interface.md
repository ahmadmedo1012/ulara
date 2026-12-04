# better-interface — home `/` (r390)

Method: `better-interface` cross-domain review (accessibility, layout, writing,
typography, colour, UI polish, motion) over the pre-r390 production state, from
measured evidence only — `oil-ui/scripts/shoot.mjs` lint + full-page/viewport
captures at 1440×900 and 390×844 (light), plus the landing DOM/contracts.

Evidence: `/tmp/r390-shots/home-before2/` (before), `/tmp/r390-shots/home-lhfix/`
(after the first fix), `/tmp/r390-shots/home-bands/` (band walk).

## Ranked findings (before)

| # | severity | domain | finding | evidence | action |
|---:|---|---|---|---|---|
| 1 | major | typography | Multi-line Arabic body copy at `--lh-snug` (1.26) — below the AGENTS §6 Arabic floor `max(dsLh, 1.35×fs)`: hero lead `p.w369-lead` and the step bodies `w369-step > span:last-child` (shoot.mjs `tightLeading` ×6 per viewport) | shoot lint report.json | **FIXED** (r390 slice 1): the three seats (incl. the ≤700px hero override) now ride `max(var(--lh-snug), 1.35)` — re-shoot lint clean at both widths |
| 2 | moderate | composition | Page height ≈ 19 942 px at 1440 (full capture) — the numbered argument is long; per-band protagonist must stay readable at each scroll stop or the argument dilutes | full-page capture | Band walk review (home pass); scroll-narrative evidence in `home-bands/` |
| 3 | minor | UI polish | Hero product card and band plates carry heavy decorative layering (arch plates, medallions, grain) from r389 — group-with-space-first must not regress into boxed-in-boxed | visual | Eyes-first pass on each band (home pass) |

Clean (measured, no findings): console errors 0 · horizontal overflow 0 · failed
images 0 · intro-gate hermetic skip honoured (`ulara-intro-skip`) · funnel
contract 5 register + 5 login affordances present (pinned by
`frontend/tests/unit/landing-funnel.test.tsx`).

## Pending measurements (home full pass — recorded when measured)

- better-colors pairing table (light + dark, AA) — measured in the pass.
- Touch targets 44px / focus-visible / 200% text / forced-colors — verified in
  the pass + reviewer round.
- Dark-mode parity shoot (`?`/`data-theme=dark`), mobile CTA-in-viewport check.
- Motion feel + `motion_check.mjs` + reduced-motion equivalents.

## After (measured — 2026-12-04)

| domain | before | after | evidence |
|---|---|---|---|
| typography | tightLeading ×6 (lh 1.26 on hero lead + step bodies + fine print) | **0** — Arabic floor `max(lh-snug,1.35)` on all flagged seats | re-shoot lint clean (`/tmp/r390-shots/home-fix3`, `home-lhfix`) |
| colour | chip/reward-cost text 4.00:1 / 4.47:1 (< 4.5 small text) | **AA** — theme-safe ink (`--warning-ink`), verified in BOTH themes | lint contrast checks clean light (`home-fix3`) + dark (`home-dark`) |
| UI polish | box-in-box ×2 (today/wallet 5+3 inner boxes) + levels stage (3) | **0** — rows/items/stage un-boxed to spacing + tint | lint clean; eyes-first hero readable <3s |
| writing | 8 demo-disclaimer strings (B0-5) | tracked (ledger NEXT) — wording pass | B0-5 |
| composition | entrance 1600ms first-screen (motion) | **520ms** | `motion_check` v2: `/tmp/r390-motion/home-desktop-v2` |
| a11y | marquee 6s loop, no pause control (WCAG 2.2.2, B0-1) | pause/resume control (aria-pressed, keyboard) + hover pause | 4d345ea6 |
| a11y (bidi) | ratio chips rendered «30 / 12» (B walk) | `<bdi dir="ltr">` isolates «12 / 30» | 4d345ea6 |
| state consistency | section pill lagged band numerals one screen (B0-4) | pill names the active band (observer), pips keep read-progress | 4d345ea6 |

Clean measured in both runs: console 0 · horizontal overflow 0 (320–1440) · failed images 0 · reduced-motion fully guarded (`motion_check` reduced: 0 moving).

Independent reviewer: round 0 = 8/10 (pre-fix baseline, `REVIEWS/BASELINE-home.md`);
round 1 (fresh reviewer, post-fix) = `REVIEWS/ROUND1-home.md` — score lands there.
