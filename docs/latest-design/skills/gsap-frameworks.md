# gsap-frameworks — applied

Scope: framework integration (React 18 + Vite).
Method: the skill's "register once, dispose on route change" rules.

Findings
1. No plugin registration exists (no GSAP); the equivalent is engine init/dispose in
   `sheetLenis.ts` with route-aware teardown.
2. The conductor survives route changes without leaking listeners (detach on idle).
3. Vite chunking: motion code is inside the existing chunks, no new chunk added by this branch.

Status: applied; no install; init/dispose contract satisfied.
