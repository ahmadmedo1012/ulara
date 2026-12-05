# impeccable — applied

Scope: primitives + shared surfaces (`components/primitives`, `styles/components.css`).
Method run: impeccable's deterministic QA list (contrast, states, rhythm, focus, motion)
applied by hand — the bundled live-browser engine needs a Chrome session this branch does
not own, so the checks were run against the shipped token values and the r393 measurements.

Findings
1. Contrast: every token pair measured in `docs/redesign/r393/CONTRAST.md` — text ≥4.5:1,
   UI ≥3:1, zero failing pairs. Passes the skill's AA gate.
2. States: one register (`--state-layer-hover: 5%` / `-pressed: 8%`), no component-local
   literals (r393 state-layer law). Passes.
3. Rhythm: spacing ladder from tokens only; `check-raw-css.sh --strict` rejects raw values.
4. Type: `font-synthesis` gap found and fixed in `styles/base.css` (see frontend-design row) —
   real drawn weights everywhere.

Status: applied; one shared fix landed via the frontend-design commit.
