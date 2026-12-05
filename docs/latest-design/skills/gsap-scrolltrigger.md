# gsap-scrolltrigger — applied

Scope: scroll-linked seats (`styles/landing/r369.css`, `lib/motion/sheetLenis.ts`).
Method: the skill's "prefer native scroll-driven CSS where it exists" guidance.

Findings
1. Scroll-linked animation already ships natively: `@supports (animation-timeline: view())` blocks
   with a named `--w369-run` timeline (4 declarations in `landing/r369.css`) — the compositor
   runs it off the main thread, which ScrollTrigger cannot beat.
2. No pinning is needed: the landing's sticky seats use CSS `position: sticky`.
3. ScrollTrigger's own value (scrub with easing, pin math) is already covered by the Lenis engine +
   the native view timeline. Adding GSAP would duplicate both.

Status: applied as a comparison; native timeline preferred with the reason recorded. No install.
