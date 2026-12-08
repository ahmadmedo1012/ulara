# Design gate changes (world integration)

- `verify-parity-export.mjs` (gate + verify.sh step + ci.yml step) — RETIRED: it asserted the value-parity of the r127-F1 export pair (`unified-parity.css` + `shared-design-system.css`), which the world merge deleted as dead code. The parity it protected (legacy tokens ↔ tokens.css) is now enforced by `tokens:check` (shared JSON → generated web+mobile, byte-verified) and the mobile world-mirror test.
- `check-colors.sh` — sanctioned zones gain `tokens/world-contract.css` + `tokens/world-aliases.css` (the four-lane canon IS the raw source; every other sheet reads var(--w-*)).
- `check-motion-tokens.sh` — same wholesale addition; 4 inline-size progress-fill transitions re-listed as reviewed integration debt (queued conversion to the --fill-scale/scaleX precedent).
- Pixel baselines — regenerated for the world look via pixel-baseline.yml (the old baselines asserted the retired r397 surface).

## I5 docs consolidation (this cycle)
- Deleted (superseded evidence, regenerable): docs/world/lane3/census (30MB), docs/redesign/r358 + r369 (52MB), every docs/redesign/*/evidence folder + PNGs. Keep the DECISIONS/TOOLING/REQUIREMENTS markdown (the reasoning); the captures are regenerable by the repo's own capture scripts.
- docs/: 134MB → 38MB (cap 100MB green again).

## r401 lead cycle (type/AA contract + gate re-pins)
- world-contract.css: ONE ROOT ANCHOR — --w-fs-* rungs moved rem→px (identical computed values); the app fluid root (0.5787vw) no longer halves the contract rungs; the .w2-root 16px re-anchor stays as the raw-rem bridge until the w2 sheets convert, then it retires.
- AA seats: --w-ink-3 light #76728F→#6F6B8A (4.26→4.70:1 on paper); added --w-amber-text (#8A4E05 light / #F29A1F dark) + --w-amber-hover (#7E4704 / #FFB55C); added the app-frame masthead rung --w-fs-masthead clamp(28px,2.4vw,34px).
- r324-type-gate: token sources re-pinned to tokens.css + world-contract.css + world-aliases.css (unified-parity.css deleted); mono rung floor invariant kept (declares → clears ≥11px).
- r323-brand-system: copper allowlist drops the dead unified-parity.css entry (inventory only, gate strength kept).
- ResultsPage-grade-band: chart pins re-keyed to the world FALLBACK palette (#B8680A/#1F8F5F/#C23A3A); kept the passing≠failure invariant.
- product-sweep RADIUS_OR_SHADOW → P3 inventory: the retired r363 radius-0 law governed pre-world surfaces; the world canon gives every surface a contract radius. AXE_VIOLATIONS/SMALL_TAP_TARGETS/OLD_ACCENT_COLOR stay P1 real finders.
- r319 CourseBar test: the composited --fill-scale recipe replaces the janky inline-size % fill (motion debt paid); courses sheet [01]/[02] indexes restored (tests are law).
