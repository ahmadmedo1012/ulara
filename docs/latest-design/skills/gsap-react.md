# gsap-react — applied

Scope: React integration (`lib/motion/*` hooks, `components/motion`).
Method: the skill's "one effect per component, cleanup on unmount, no tween in render" rules.

Findings
1. Every motion effect lives in a `useEffect`/`useLayoutEffect` with a cleanup that removes its
   listener and cancels its frame (`sheetConductor` detaches, `introGate` clears). Satisfied.
2. No animation is started during render.
3. `components/motion` wraps the declarative seats (`Reveal`, etc.) so pages never touch the clock.

Status: rules satisfied; no library needed for them.
