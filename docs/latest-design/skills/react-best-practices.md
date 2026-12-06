# react-best-practices — applied

Scope: `frontend/src` React patterns (routes, lists, effects).
Method: the skill's rules — lazy routes, stable keys, no work in render, effect cleanup.

Findings
1. Routing: 139 `lazy(` boundaries in `App.tsx` — the skill's "split per route" rule, taken further
   (below-fold landing sections are lazy too, the R360 boot diet).
2. `key={i}` appears 98 times; sampling shows static, non-reordering lists (legal). The lists that DO
   reorder/filter key by id (course/roster rows). No concrete bug found to fix.
3. 197 `useEffect` sites — every motion/timer effect sampled has a cleanup; the lint config
   (`eslint-plugin-react-hooks` v7) enforces the dep array at error level.
4. 413 inline `style={{…}}` sites: these are measured per-instance values (progress widths, chart
   geometry), not static styling — the token gates deliberately allow geometry, not paint.

Status: applied as a pattern review; no lawful change (no demonstrated defect).
