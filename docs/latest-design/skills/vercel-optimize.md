# vercel-optimize — applied

Scope: the bundle + load path (`scripts/check-bundle-size.mjs`, `index.html`, `vite.config`).
Method: the skill's measure-first loop (route weight, preload, font loading, third parties).

Findings
1. Ceiling: 878 KB gz total, entry ≤ 92, pdf ≤ 110 — enforced by the gate on every build. This
   branch adds ZERO JS (two CSS declarations + one img attribute), so the measured total is
   unchanged; no raise requested.
2. Fonts are self-hosted, subset-split, and `fonts.css` is imported first to avoid a FOUT swap.
3. No third-party script tags in `index.html`; the CSP hash gate pins the inline block.
4. The only optimization this branch could measure honestly (lazy-splitting) is already exhausted:
   the gate sums async chunks on purpose, so splitting is not a lever.

Status: applied; no change (no measurement available to justify one).
