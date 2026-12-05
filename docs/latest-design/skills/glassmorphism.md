# glassmorphism — applied

Scope: `styles/*` blur seats (29 `backdrop-filter` declarations).
Method: the skill's material rules — blur + rim + elevation + reduced-transparency fallback.

Findings
1. The repo uses `backdrop-filter` for the sticky chrome and overlays only, at a small radius, with a
   token ground behind it — so text contrast stays AA (the skill's #1 failure mode).
2. A rim highlight is present on the chrome seats via the hairline token, not a white gradient.
3. `@supports` fallback: the seats fall back to the solid token ground when the filter is absent.
4. The skill's "liquid glass" refraction is BLOCKED-BY-LAW: it would replace the paper/ink material
   (AUTHORITY.md identity clause).

Status: applied; 1-3 verified; 4 recorded as law conflict.
