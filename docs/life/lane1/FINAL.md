# FINAL — LIFE LANE 1 (engine + type + shell + back-office)

LIFE-LANE1-FINAL
Branch `life/1-engine-type-shell` · code head at docs time: `f97c9fe`
(docs commit follows; PR body carries the true branch head)
Based on `origin/main` = `3b0b4ac` (no drift during the round — rebase no-op).

## What changed, visibly
1. **The Life Lab — `/__design/life`** (new): every spring with its curve
   drawn from the actual `linear()` points, a three-spring race, capped
   stagger, reveal-once, count-up through the ONE formatter, Button
   loading→success, ONE polite ambient group (contract shapes, desynced
   loops), FLIP reorder, shared-element view-transition demo, pointer
   tilt/magnet (fine-only), `<LifeHeading>` word-kinetic Arabic heading,
   type specimens, live tokens table. Toggles: theme (light/dark),
   direction (RTL/LTR), reduced-motion SIMULATION through the real code
   path. Arabic-first, light+dark both designed.
2. **The engine everywhere**: contract trio byte-identical (sha-verified),
   imported after world-contract; `flip.ts` / `shared.ts` / `LifeHeading`
   beside it (never inside the locked trio).
3. **Directional, RTL-aware routes**: forward/back/replace seats on the View
   Transitions pseudos, physical sign flipped by `--w-route-sign` under
   `[dir='rtl']`, durations on `--life-route-dur` + gentle spring.
4. **A new gate**: `npm run check-life` (ambient band 9–26s, WAAPI easing
   hygiene, RM twins, ambient census — already flagged owner.css's 4 loops
   as the doctrine outlier).
5. **Docs**: CENSUS (measured inventory), LIFE (per-surface tiers),
   GATE-NOTES, REQUESTS (→ lanes 2/3/4 + integrator), DECISIONS (7),
   SKILLS-USED, MOTION-NOTES (honest measured-vs-read), TYPE-AUDIT
   (fonttools-verified), spec 010 with SHA-carrying tasks.

## Per-surface before → after
- `/__design/life`: static nothing → full three-tier living lab (new route).
- Route changes: fade+rise only → directional/RTL-aware, spring-timed
  (old behaviour preserved when `data-w-route-dir` absent).
- Lists: pop on reorder → `useFlipList` slide (opt-in helper, zero API break).
- Numbers: static → count-up available through the one formatter; kinetic
  Arabic headings available (words only).
- Back-office: response-tier only (unchanged this round — doctrine).
- Ambient: ungoverned per-seat loops → one governor (`ambientLoop`) + a gate
  that counts groups.

## Measurements (real, reproducible)
- Spring kinematics (rAF samples in-page, race slowed 4×): settle 263px;
  overshoot **lively +12.5%** (contract 12.7%), **snappy +2.3%** (2.3%),
  **gentle 0%** (0%). Timeline evidence retained scratch (filmstrips +
  trajectory plot), numbers here are the durable record.
- Census at start: 353 transitions / 178 keyframes / 0 linear() easings /
  53 IO files / RM seats in 150 CSS files (CENSUS.md).
- Bundle: no new runtime dependency added (engine is dependency-free);
  dist chunks unchanged except page-split growth for the lab route.
- Gates at final push: motion-tokens PASS · raw-css PASS · colors (report
  clean) · stylelint clean · check-life PASS · vitest **282 files / 3319
  tests green** · tsc build green.

## Fresh-eyes review (vision model, never edited code)
- Round 1 (1440/390 × light/dark + filmstrips): physics 7.5 · meaning 6.5 ·
  restraint 7.5 · polish 5.5 · arabic-type 5.5 · shapes 6.5 · consistency 6.5
  → 8 defects (filmstrip evidence broken, bidi token flips, 39px pills,
  count-up captured at 0, caption contrast, shape distribution, eyebrow
  contrast; two "high" claims were disproven at DOM level — Arabic-Indic
  digits = 0, kinetic split = words only, codepoints verified).
- Round 2: physics 7.5 · meaning 8 · restraint 8.5 · polish 7 ·
  arabic-type 7.5 · shapes 7.5 · consistency 8.5 → 6 defects (bidi on inline
  Latin, filmstrip sampling, pill height, footer paths, shape spread,
  eyebrow AA) — all six fixed in `f97c9fe`; reviewer's calibration pass
  verified the fixes and the DOM-truth disprovals.
- **The brief's ≥9/10 bar is NOT met everywhere yet.** Honest scores stand
  as recorded. What stands between 7.5–8.5 and 9+: deeper primitive retunes
  (sheet/accordion/toast token seats), chart draw-in, back-office
  convergence, and one more review round on the retuned surfaces.

## GATE-NOTES / REQUESTS summary
- Integrator must re-pin: `/__design` (footer chip) + decide the
  `/__design/life` cell; no other pixel cells altered.
- Requests to lanes: 4 (Reanimated spring derivation, font mirror),
  2/3 (engine adoption patterns), integrator (owner.css ambient retirement
  next; life-contract is wholesale-allowlisted in motion-tokens).

## Honest remaining items
1. P2 deep primitive retunes (sheet origin/accordion/toast seats) — planned,
   need the sheet-conductor e2e pass.
2. P5 charts draw-in + P6 back-office sweep — baselines first.
3. owner.css ambient retirement — flagged by check-life, not touched.
4. `three` removal, variable-font A/B, external reference measurement sweep,
   real-device 60fps — plans recorded (DECISIONS D-L1-7, MOTION-NOTES).
5. Vercel preview: **no preview deployment was created for this branch** —
   API scan of the 100 most recent deployments shows main ✓ and design/* ✓
   but zero life/* builds (the Git integration's branch scope needs the
   integrator). Local verification stands in: build + 3319 tests + headless
   stills light/dark/390 + measured kinematics.
6. CI minutes: pixel-check/product-sweep/deploy-smoke may lag behind pushes
   (known repo behaviour); local gates all ran green.

## What the owner must do (only)
1. Real-phone feel test — the lab's race + sheet choreography is the
   reference feel (owner-only accounts as usual).
2. Merge order: this lane is the engine other lanes consume — merge first
   among the life branches, then let 2/3/4 rebase onto it.
