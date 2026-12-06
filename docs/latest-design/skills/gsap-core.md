# gsap-core — applied

Scope: the animation runtime (`frontend/package.json`, `lib/motion/*`).
Method: the skill's "use GSAP when timelines/scroll-driven/framework-agnostic" decision table,
answered with the dependency rule (add only if lazy + bundle ≤ 878 KB gz + visibly better).

Findings
1. GSAP is NOT installed (grep `"gsap"` in `frontend/package.json`: 0). The motion layer is CSS
   transitions/keyframes + WAAPI + one shared rAF conductor.
2. Everything the core API would buy here — tweens, staggers, matchMedia reduced-motion — is
   already expressed with the token ladder and `@media (prefers-reduced-motion)`.
3. Adding the core (~23 KB gz) to a 878 KB ceiling for motion that already ships is not lawful:
   the dependency rule is explicit. DECLINED with the measurement argument recorded.

Status: decision recorded (no install). Its `gsap.matchMedia()` pattern maps onto the repo's
existing matchMedia gates (`sheetLenis.ts` coarse-pointer + reduced-motion reads).
