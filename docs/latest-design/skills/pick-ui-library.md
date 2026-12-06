# pick-ui-library — applied

Scope: the dependency surface (`frontend/package.json`).
Method: the skill's curated list, checked against what the repo already uses.

Findings
1. Primitives/overlays: hand-built + Radix-free, all focus/escape/scroll-lock logic owned in
   `components/overlays`. Adding a drawer library would duplicate it (and the bundle gate forbids
   the weight) → not adopted, with the reason recorded.
2. Charts: the repo draws its own SVG charts; no chart library.
3. No new dependency was added by this branch: every B2 skill was applied with CSS/WAAPI.

Status: applied as a dependency review; zero additions (bundle ceiling 878 KB gz is binding).
