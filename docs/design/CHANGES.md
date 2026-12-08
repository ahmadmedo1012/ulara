# Design gate changes (world integration)

- `verify-parity-export.mjs` (gate + verify.sh step + ci.yml step) — RETIRED: it asserted the value-parity of the r127-F1 export pair (`unified-parity.css` + `shared-design-system.css`), which the world merge deleted as dead code. The parity it protected (legacy tokens ↔ tokens.css) is now enforced by `tokens:check` (shared JSON → generated web+mobile, byte-verified) and the mobile world-mirror test.
- `check-colors.sh` — sanctioned zones gain `tokens/world-contract.css` + `tokens/world-aliases.css` (the four-lane canon IS the raw source; every other sheet reads var(--w-*)).
- `check-motion-tokens.sh` — same wholesale addition; 4 inline-size progress-fill transitions re-listed as reviewed integration debt (queued conversion to the --fill-scale/scaleX precedent).
- Pixel baselines — regenerated for the world look via pixel-baseline.yml (the old baselines asserted the retired r397 surface).

## I5 docs consolidation (this cycle)
- Deleted (superseded evidence, regenerable): docs/world/lane3/census (30MB), docs/redesign/r358 + r369 (52MB), every docs/redesign/*/evidence folder + PNGs. Keep the DECISIONS/TOOLING/REQUIREMENTS markdown (the reasoning); the captures are regenerable by the repo's own capture scripts.
- docs/: 134MB → 38MB (cap 100MB green again).
