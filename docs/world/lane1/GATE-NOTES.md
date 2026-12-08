# Lane 1 — Gate Notes (for the integrator)

Gates/baselines my work moves and why (integrator re-pins after merge):

1. `frontend/tests/unit/chartTheme.test.tsx` — the FALLBACK palette assertions re-keyed from the r397 crimson canon to the world contract (amber #F29A1F, paper #F4ECDC). 27/27 green.
2. Pixel-baseline PNGs — NOT regenerated (per brief). Every shot harness capture under `scripts/shots/` is local-only. All css-shots / pixel ratchets asserting the OLD look will fail on this branch by design; re-pin after merging all four lanes.
3. `stylelint` ratchets — the world layer introduces no raw hex outside `world-contract.css` (the sanctioned source) and `world-aliases.css` (color-mix derivations + var refs only, one steps() easing). If the raw-color ratchet flags `scripts/` (not shipped), that path is not part of the build.
4. check-colors / raw-css / motion-tokens / icons — same principle: the contract file is the single sanctioned colour source; aliases reference it. Re-baseline the counters on integration.
5. Bundle/size ceilings — the world layer adds ~28KB of CSS before gzip (~6KB gz); no JS growth (transitions are pure CSS + 60-line orchestrator). The deleted `unified-parity.css` (1336 L) + `shared-design-system.css` (404 L) offset it.
6. Old design-law tests asserting crimson/`#C82924` seats: chartTheme (rewritten, green). Any others live in lane 2/3 files — theirs to move.
7. `--a-*` andrew tokens, andrew/*.css, landing/*, student/*, teacher/*, mobile — untouched (lanes 2/3/4).

Files touched outside lane 1: NONE. (main.tsx is lane-1 owned as the entry chain; App.tsx likewise per §2 "App.tsx, routes.ts".)
