# tasks.md — 010-life-engine-type-shell (all ticks carry commit SHAs)

- [x] P0 Branch `life/1-engine-type-shell` from `origin/main` (`3b0b4ac`) and push early — `64e3b49`
- [x] P0 Contract trio byte-for-byte (programmatic extraction, sha-verified) — `64e3b49`
- [x] P0 Motion census via rg → `docs/life/lane1/CENSUS.md` — `64e3b49`
- [x] P1 Engine imported right after world-contract in `main.tsx` — `64e3b49`
- [x] P1 Life Lab at `/__design/life`: live spring curves from linear() points, race, stagger/reveal/count/ambient/pointer/FLIP/shared-element/kinetic-heading/type/tokens + theme/RTL/RM toggles — `4a8dbd2`
- [x] P2 `useFlipList` (transform/opacity FLIP) — `4a8dbd2`
- [x] P2 `useSharedElement` + `withSharedTransition` (VT API, graceful no-op) — `4a8dbd2`
- [x] P2 `<LifeHeading>` word-level kinetic heading (Intl.Segmenter, words only, RM plain) — `4a8dbd2`
- [x] P2 Count-up through the ONE formatter (`formatInt`/`formatPct1`); ships visible values — `4a8dbd2` + `f97c9fe`
- [x] P4 Directional RTL-aware route seats (`data-w-route-dir`, `--w-route-sign`, life-token durations with world fallbacks) — `d59a70b`
- [x] P7 `check-life` gate wired as `npm run check:life` + first ambient census — `d59a70b`
- [x] P7 Gate evolution: life-contract in motion-tokens allowlist, life-var stripping in easing check — `4a8dbd2`
- [x] P7 Type/heading compliance for the lab sheet (rungs, ≤600 weights) + route-titles pin — `d59a70b` + `f97c9fe`
- [x] P3 Font audit with fonttools cmap verification → `docs/life/lane1/TYPE-AUDIT.md` (decision: keep pairing) — this commit
- [x] P8 Two fresh-eyes review rounds, defects fixed — `f97c9fe` (scores in FINAL.md)
- [x] P8 Docs: LIFE / GATE-NOTES / REQUESTS / DECISIONS / SKILLS-USED / MOTION-NOTES / TYPE-AUDIT / FINAL — this commit
- [x] P8 Rebase on origin/main, PR opened (not merged), Vercel preview state recorded — this commit

## Honest deferred list (NOT ticks, on purpose)
- P2 sheet/accordion/toast deep retunes (conductor token seats) — needs the
  sheet e2e pass; recorded in LIFE.md.
- P5 chart draw-in rewrites — pixel baselines must be re-pinned first.
- P6 back-office convergence sweep (280→2560) — response-tier-only work.
- owner.css ambient retirement (4 loops) — doctrine outlier, flagged by
  check-life.
- `three` removal, variable-font A/B, external reference measurement sweep,
  real-device 60fps verification — plans recorded in DECISIONS/MOTION-NOTES.
