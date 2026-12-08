# Lane 4 — cross-lane requests (needs something outside this lane; work continues meanwhile)

## R1 — the app-icon grounds should follow the world palette (lane 1 owns the root script)
`scripts/brand/build-app-icons.mjs` (repo root — the canonical icon generator
for `apps/mobile/assets`) pins its own `PAPER = #F6F0E4` / `INK = #0E1020`.
Request: re-key them to the world contract (`#FBF6EC` / `#1E1A3C`) and
regenerate + commit the 8 drifted PNGs from a CI-matching sharp so
`icons:check` goes green again (it is red on MAIN today — run 47722791698 —
with the same 8-asset drift, independent of this lane). Until then the
launcher icon keeps the old deep-ink ground, which reads fine against the new
UI, so nothing blocks.

## R2 — re-key `shared/design-tokens.json` at integration (lane 1)
The mobile app no longer paints from the generated sheet (it paints from
`@/brand/world`). Two follow-ups at integration time:
1. Re-key the shared JSON to the world values so `tokens.generated.ts` (web
   + mobile) stop carrying the retired crimson; `web-parity.test.ts` layer 1
   then re-pins on the new generated pair.
2. The forward mirror layer in `web-parity.test.ts` un-skips automatically
   once `frontend/src/styles/tokens/world-contract.css` exists (lanes 1–3) —
   it then asserts the CSS equals `@/brand/world` byte-for-byte on every
   `--w-*` seat.

## R3 — contract proposals (lane 1 evolves the contract)
- `--w-ink-3` (#76728F) measures **4.26:1** on `--w-paper` — below the AA
  text floor the contract itself demands. The app's text seats use an
  AA-derived ink (#635E7B: 5.7/6.1/4.7 on paper/surface/paper-3); proposal:
  darken `--w-ink-3` or mark it decorative in the contract.
- The amber text rung: `--w-amber-deep` on paper is 3.88:1, so small amber
  text cannot exist (the contract already implies this: "amber is a fill").
  The app uses `#8A5106` (5.98:1) where accent-colored TEXT is unavoidable —
  propose adding `--w-amber-text` to the contract.
- The amber pressed/hover fill: propose `--w-amber-hover #C9801A` (the dark
  theme's own deep amber) so the ink label keeps 5.19:1 on the pressed fill.

## R4 — schema drift on main (backend agent)
`apps/mobile/src/api/schema.generated.ts` has drifted on main (CI run
47964231776) — a backend route changed without regenerating. Lane 4 must not
touch `src/api/**`; the backend agent or integrator should run
`npm run api:types` (apps/mobile) and commit.
