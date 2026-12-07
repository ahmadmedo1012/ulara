# ULARA r397 — Task Queue (`QUEUE.md`)

> Statuses: `todo` | `doing` | `review` | `done` | `blocked`
> One file = one owner per wave (see `OWNERSHIP.md`).

| ID | Phase | Lane | Owner | Title | Files Owned | Acceptance | Status |
|---|---|---|---|---|---|---|---|
| P0-BOOT | P0 | C | Lead | Repo setup, secrets isolation, worktrees, baseline gates, coord files | `docs/redesign/r397/*` | Branches pushed, all baseline gates measured, `HANDOFF.md` logs DB safety | done |
| P1-REF | P1 | C | Lead | Reference study (Santioni Spirits + 5 craft benchmarks) via Playwright/CDP | `docs/redesign/r397/refs/santioni.md`, `refs/benchmarks.md` | Mechanics, timing, network/GL profile, art grammar recorded (own words, zero ripped assets) | done |
| P1-SWEEP | P1 | C | Lead | Baseline `sweep.mjs --matrix=full` + Lighthouse mobile baselines | `docs/redesign/r397/SCORECARD.md` (+ `~/ulara-evidence/r397/baseline/`) | Full baseline P0/P1/P2 counts and CWV/LH scores recorded | done |
| P1-AUDIT-A | P1 | A | Lead (solo) | UI audit of Auth + Student (21) + Teacher (8) + Exams vs live & local | `docs/redesign/r397/FINDINGS.md` | Baseline sweep + route audit recorded | done |
| P1-AUDIT-B | P1 | B | Lead (solo) | UI audit of Public + Legal + Errors + Admin + Quality + Owner + Institutional | `docs/redesign/r397/FINDINGS.md` | Baseline sweep + route audit recorded | done |
| P2-IDENTITY | P2 | C | Lead | "القرمزي والحبر والورق" tokens (`design-tokens.json`), culori CONTRAST.md, OFL fonts, motion, layers | `shared/design-tokens.json`, `docs/redesign/r397/CONTRAST.md`, `frontend/public/fonts/*`, `frontend/src/styles/fonts.css`, `tokens.css`, `motion.css`, `base.css` | `tokens:check`, `check:colors`, `check:raw-css`, `check:motion-tokens`, AA contrast proven | done |
| P3-EXP-ENGINE | P3 | A | Lead (solo) | Experience Engine M1: WebGL2 ink dye sim + paper shader + input intents + act state machine + T2/T1/T0 ladder + `?seed=&t=` harness | `frontend/src/components/landing/experience/engine/**` | Acts 0..V state machine, dye sim, intents (hold/tap/key/wheel/swipe), deterministic mode, 60fps desktop | done |
| P3-EXP-ART | P3 | B | Lead (solo) | Experience Art & Content M1: procedural tessellation/arabesque/hatching/halftone/seals + calligraphy SVG paths + Arabic copy + T0 twin | `scripts/art/ink-world/**`, `frontend/src/components/landing/experience/art/**`, `copy.ts`, `CollectionDemos.tsx` | Reproducible generators, 20 station seals, RTL comic panels, `copy-lint` 0 violations, T0 static twin | done |
| P3-AUDIO | P3 | C | Lead | Generative Web Audio engine (Ney/Oud/Daf/Drone, maqam Rast/Hijaz, adaptive ink velocity, muted default) | `frontend/src/components/landing/experience/audio/**` | Muted by default, opt-in Act 0, header toggle, zero audio files | done |
| P3-INTEGRATE | P3 | C | Lead | Assemble lazy Experience chunk + semantic HTML progressive enhancement + header "ابدأ" + funnel contract + E2E tests | `frontend/src/pages/LandingPage.tsx`, `ExperienceShell.tsx`, `experience.css`, `r397-experience.e2e.ts` | Funnel intact (11/11), no-JS readable HTML, lazy chunk 49.66KB raw, E2E 2/2 pass | done |
| P4-SHELL-PRIM | P4 | C | Lead | App shell, topbar, sidebar, bottom dock, route ink-wipe, shared primitives, `/__design`, `/__brand`, `/__plates` | `frontend/src/components/layout/**`, `frontend/src/components/ui/**`, `frontend/src/pages/{Brand,Design,Plates}Page.tsx` | Unified القرمزي والحبر والورق primitives & shell, light/dark, RTL, focus ring unobscured | todo |
| P4-ROLL-A | P4 | A | ember-A (deepai/mimo-2.6-pro) | App-wide rollout Wave A: Auth + Student + Teacher + Exams + Training + Community + Document viewer | `frontend/src/pages/{auth,student,teacher,exams,community}/**`, `AuthPage.tsx`, `RegisterPage.tsx`, `DocumentViewerPage.tsx` | All routes in COVERAGE updated, light/dark/sizes, sweep P0=0 P1=0 | doing (experience lane A-1..A-3 first, per brief §3.1) |
| P4-ROLL-B | P4 | B | ember-B (deepai/muse-ember) | App-wide rollout Wave B: Public + Legal + Errors + Admin + Quality + Owner + Institutional | `frontend/src/pages/{admin,owner,quality,institutional,legal,campus,capabilities,colleges,competitions,vision}/**`, `PublicPages.tsx`, `Error*`, `MaintenancePage.tsx` | All routes in COVERAGE updated, light/dark/sizes, sweep P0=0 P1=0 | doing (B-5..B-7 dispatched) |
| P4-BRAND-MAIL-MOB | P4 | C | Lead | Email templates (Resend), PWA/OG/favicon/manifest, `apps/mobile` theme tokens, `DESIGN.md` + `docs/design-system.md` | `backend/src/lib/mail.ts`, `frontend/public/*`, `frontend/index.html`, `apps/mobile/src/design/*`, `DESIGN.md` | Email verified (<=20 test sends), mobile tests green, CSP hash synced, docs updated | todo |
| P5-VERIFY | P5 | C | Lead | Full `verify.sh`, full sweep, LH CI, Vercel preview comparison, EFI scoring | `docs/redesign/r397/SCORECARD.md`, `COVERAGE.md` | All gates green, EFI >= 90 | todo |
| P6-LOOP | P6 | C+A+B | All | Continuous improvement rounds until 2 consecutive rounds have no >P3 finding & targets met | — | `OVERHAUL_REPORT.md` + Draft PR open | todo |

## تحديث lead — نهاية جلسة الليلة (r397波)
- R1 مغلق: موجة 1 (B-1..B-5 + A-1..A-2) + موجة 2 (A-3 + MT-B6) مدموجة · بطارية tests/e2e **226/0/18** (كانت 213/0/18) · a11y-gate 0/0 × 24 · tsc 0 · vitest 280/3273
- Bundle diet 1+2 (engraver runtime, تطابق حرفي + بصمات ذهبية): 878.4 → 878.5 بعد نمو ميزات A-3/B-6 · المتبقّي +0.5KB = chapters/story المزدوجة — يزول بمقابلة MT-A4
- fix ccdffd33: ألواح الأخطاء (nf-title → --fs-app-h1 غير المطبَّق + إيقاع nf-scene) — عقد r397-error-plates 8/8
- المهمات الجارية: MT-A4 (R2 story swap) · MT-B7 (editorial plates)

## Wave 8–9 — برنامج المطابقة شبه الكاملة (MATCHING.md §3)

| ID | Lane | Owner | Title | Files Owned | Acceptance | Status |
|---|---|---|---|---|---|---|
| M-L1 | wave8 | ember (delegate) | Landing primary matching pass: r369.css hero/bands re-seat on the printmaking grammar | `src/styles/landing/r369.css`, landing sections markup | pastels/shadows/gradients gone, flat ink+keylines, stylelint baseline exact, before/after captures | doing |
| M-L2 | wave8 | ember (delegate) | Experience pacing ±20% of the reference profile + act seams wipe-only (vortex only on the door) | `frontend/src/components/landing/experience/**` (not landing sections), `experience.css` | measured timings recorded, seam verdicts, tsc+stylelint green | doing |
| M-L1b | wave9 | — | The rest of the landing family: `r369-pages.css` + `r369-app.css` + footer/starfield de-glow | the two sheets + `LandingPage` tail sections | same grammar bar as M-L1 | todo |
| M-L3 | wave9 | — | Dark landing night-canon full pass (ground #121212, surfaces ramp, accent fill #E54842, text #F06B65 — no purple glow blobs) | landing sheets dark blocks | dark 390/768/1440 captures clean of retired pastels/glow | todo |
| M-L4 | wave9 | — | Finish gate: one-section-per-screen + equal edges + a hero entrance and 1–2 dealt moments per page (taste checklist), then pairs review | landing + shell | checklist recorded in MATCHING.md §4 | todo |
| M-FONTS | wave9 | — | F-land-fonts-flash: first landing paint must be inked (font-display/entrance gating root cause) | hero entrance path | blank-paper frame never occurs on fresh load | todo |
| M-VERIFY | wave9 | lead | Post-wave: full unit battery, capture-chapters 24/24, sweep matrix, LH mobile CLS re-measure | SCORECARD.md | all green, numbers measured | todo |
