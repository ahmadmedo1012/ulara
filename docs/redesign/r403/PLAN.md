# r403 — PLAN (frozen until a wave boundary)

Base: `origin/main` @ `3c1f4ceb` (2026-12-09). Canon: **WORLD** look + **LIFE** motion.
Evidence root: `~/ulara-evidence/r403/` (`atlas/` screenshots, `gallery/index.html`).

## 0. Measured facts this plan starts from

| fact | value | how it was measured |
|---|---|---|
| Atlas capture | role × viewport × theme, via `frontend/tests/e2e/r397-app-capture.e2e.ts` (`R397_CAPTURE_DIR`) | run, then contact sheets |
| Routes in the app | 159 (`docs/redesign/r397/gen-coverage.mjs`) | script output |
| Landing `/` | `WorldLanding` (world hero, amber CTA, pastel shapes, FAQ) | screenshot |
| Retired code out of the public route | `components/landing/experience/**` (`ExperienceShell` has no mount), andrew ticker (`w369-marquee`) | grep + a 258-test run |
| Belt defect found and fixed this round | `useLifeReveal` disposed its own IntersectionObserver → every `[data-life-reveal]` group stayed `visibility:hidden` in dev (all six groups on `/student/dashboard`) | probe + fix in `3c1f4ceb` |
| Belt scope defect fixed | `verify.sh` ran 1 of 60 e2e specs by default | `scripts/verify.sh` now runs the whole suite |

## 1. Ranked backlog (A = visibly broken/ugly on a high-traffic screen, B = family coherence, C = polish)

Numbers are the ids used in commits (`r403-A3`, …).

### W1 — Landing & public face (lane A: landing/auth/errors/motion; lead: header/footer/system)
- **A1** `/` hero reads as a standard SaaS hero, not the world story. Fix: one sentence of product story + the appliance picture; keep cream paper + amber CTA. Accept: 1440 and 390 screenshots, hero headline + subline + 2 CTAs above the fold, no pastel clutter at 390.
- **A2** auth at 390: the demo-accounts panel is cut mid-row at the fold (lane backlog). Fix: re-seat the panel below the form on <900, no horizontal cut. Accept: 390 screenshot, panel rows whole.
- **A3** 404/403 at 390: decoration too heavy — one accent cluster, two CTAs on one row. Accept: 390 screenshot, 2 CTAs one row, one accent cluster.
- **B1** footer/header parity across public pages (world chrome everywhere). Accept: 6 public routes at 1440/390.
- **C1** landing motion: stagger + scroll reveals on the LIFE springs only; reduced-motion twin. Accept: motion strip + `getAnimations()` names.

### W2 — Student core (lane B)
- **A4** dashboard: KPI band sits below the fold at 1280×800 and only reveals on intersect — confirm the band is legible and the reveal never delays content. Accept: 1280 + 390 screenshots, CLS ≈ 0.
- **A5** lesson-completion moment (tick draw + bar fill + next-up) — new, LIFE springs. Accept: strip + screenshots.
- **B2** course→detail shared-element transition (`RowItem` `style`/`vtName` passthrough). Accept: strip.
- **B3** mastery matrix / path empty + error states (illustration phase API). Accept: screenshots.

### W3 — Teacher / Admin / Quality (lane B)
- **B4** tables/filters/dialogs one grammar; **B5** grading, exam-builder, empty states. Accept: 3 screens each.

### W4 — Owner / Institutional / Campus / Capabilities / Community / Competitions / PDF (lane lead)
- **B6** these stay static: pick the 4 highest-traffic, give them the shell + state grammar only. Accept: screenshots.

### W5 — System grammar (lane lead; contract files byte-stable unless listed here)
- **A6** `useLifeGate` (IO + tab visibility) for every ambient loop; **A7** `pointerLife` release event so magnet composes with hover-lift/press; **A8** `.btn` magnet+press precedence; **B7** `inline-start` transform-origin sweep; **B8** focus ring not clipped under sticky bars; **C2** tanween policy (one rule, applied).

### W6 — Channels (lane lead)
- **B9** email/OG/PWA/manifest identity; **B10** `apps/mobile` life parity (its own track: JS only, binary needs a new build).

### W7 — Final detail pass
- **C3** 20 highest-traffic screens at 2× DPR crops: alignment, optical icon size, radius/border/shadow steps, type rhythm.

## 2. Ownership split (no two lanes in one file)
- **A** `components/landing/world/**`, `styles/landing/**`, `pages/auth/**`, `styles/auth/**`, error pages, `lib/life/**` additions that the plan names.
- **B** `pages/student/**`, `pages/teacher/**`, `pages/admin/**`, `pages/quality/**`, their `styles/{student,teacher,admin,quality}` sheets.
- **Lead** shell (`components/layout/**`), `styles/tokens/**` (only with a contract note), `styles/world/index.css`, integration, shipping, channels, docs.

## 3. Acceptance rule (every item)
Screenshot path (1440×900 and 390×844) or motion strip under `~/ulara-evidence/r403/` + one measured number. An item without a viewed image is not done.

## 4. Wave gates
F0 save: HMR + 1 screenshot. F1 commit: eslint on changed files, `check-life`, `check-motion-tokens`, `check-colors --strict`, unit tests of changed files. F2 wave: `npm --prefix frontend run build`, `vite preview` smoke, funnel e2e, login e2e, 3 viewed hero screenshots. `verify.sh` runs in CI, not in the loop.
