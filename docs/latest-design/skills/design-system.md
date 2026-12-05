# design-system — applied

Scope: `frontend/src/styles/tokens/*` + `shared/design-tokens.json` + generated sheet.
Method run: the skill's three-layer token audit (primitive → semantic → component).

Findings
1. Three layers exist: raw ladder in `tokens.generated.css` (radius/space/type ladders),
   semantic seats (`--text`, `--border-strong`, `--gold-ink`…) and a documented
   component layer — "Role tokens — components consume these" (two blocks, light + dark).
2. Generation is one-way and guarded: `scripts/tokens/build.mjs --check` fails on drift, so
   the JSON is the only writable source. This is stronger than the skill's manual discipline.
3. Seat naming is stable; the skill's "never rename a semantic seat" rule is enforced by the
   parity export gate (`scripts/verify-parity-export.mjs`).

Status: satisfied by evidence (1-3). No seat added: this branch is additive-only and no
consumer needed a new seat.
