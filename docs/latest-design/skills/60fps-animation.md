# 60fps-animation — applied

Scope: `styles/*` animation declarations.
Method: the skill's composite-only audit + the FLIP/height-auto guidance.

Findings
1. No animation of `width`/`height`/`top`/`left`/`margin`/`padding` (grep: 0 in `styles`).
2. `height: auto` reveals use `mask`/`clip-path` seats instead of measured height, which is the
   cheaper technique the skill recommends.
3. `box-shadow` hover is a static token swap (`--shadow-card` → `--shadow-card-h`) on the same
   layer, not a per-frame `box-shadow` interpolation.
4. Lists that reorder use transform + a reserved box (no layout animation).

Status: applied as audit; no finding (evidence above).
