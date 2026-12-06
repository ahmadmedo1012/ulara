# lenis — applied

Scope: `lib/motion/sheetLenis.ts` + `base.css` (`html[data-lenis-on]`), Lenis 1.3.30 pinned.
Method: the library authors' own checklist (recommended CSS, one frame loop, reduced motion, coarse
pointer, native-scroll parity, scrollbar).

Findings
1. Frame loop: Lenis is driven by the repo's single conductor (`lenis.raf(now)` on the shared clock),
   never its internal loop — the skill's "one clock" rule, and the page holds ZERO awake frames idle.
2. Reduced motion: the engine NEVER initialises under `prefers-reduced-motion` (native scroll). The
   skill's requirement, satisfied at the gate.
3. Coarse pointer: gated by `(pointer: coarse)` OR `(any-pointer: coarse)` (r387 widening) — Lenis
   stays off on touch-first devices.
4. Recommended CSS: the repo deliberately does NOT use `.lenis` classes — the library's
   `cleanUpClassName` strips any class containing "lenis" on scroll-state flips, so the state is an
   attribute (`html[data-lenis-on]`) and the scrollbar is hidden there instead.
5. Native parity: external `window.scrollTo` resyncs through `onNativeScroll`; programmatic resets go
   through `lenis.scrollTo(0, { immediate: true })` — the stale-clock trap handled.

Status: applied as an audit against the author's own rules — the integration is stricter than the
skill's baseline. No change.
