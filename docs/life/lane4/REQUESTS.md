# Lane 4 — REQUESTS.md (needs something outside the lane)

## R1 — contract evolution: nothing blocking (lane 1)
The contract as shipped covers everything the app needed this round. If lane 1 evolves `--life-*` (e.g. adds a shared-element duration seat), `life.ts` `sharedMs: 520` is the mobile mirror's placeholder and will re-key.

## R2 — `transformOrigin` availability on RN-web (lane 1 awareness)
ProgressBar draws with `scaleX` + `transformOrigin: "right"|"left"` (RN 0.76+ style prop). On web, react-native-web may ignore `transformOrigin` in some versions — the draw still animates (grows from the LEFT always on web). Cosmetic under RTL-web only; native (the actual app) is correct. If lane 1's web-parity mirror wants parity, a `direction`-aware wrapper on web is the fix.

## R3 — CI minutes for filmstrips (owner)
§10-P8 wants emulator filmstrips as CI artifacts. The capture rig exists (`mobile-capture-r366`); adding screenrecord+ffmpeg extraction adds minutes per run. NOT added this round — one manual milestone run is the honest budget. If the owner wants it always-on, the workflow change is ~20 lines in `mobile-capture` (lane 4 can do it on request).

## R4 — pre-existing (from world lane, still open on main): icons:check drift + schema drift
Carried from `docs/world/lane4/GATE-NOTES.md`/`REQUESTS.md` — unchanged by this lane (no root icon script, no src/api).
