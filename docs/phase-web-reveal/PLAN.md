# Phase WEB reveal-on-scroll: plan

Owner pain: on phones, shapes/elements pop in when scrolling STOPS instead of
staying visible and animating continuously during scroll.

Suspects (from code read, to be verified by measurement before any change)
1. motion.css `.is-scrolling [data-reveal][data-revealed]` forces animation:none
   (instant resolve) while the shell scroller moves; AppShell clears the class
   160ms after the last scroll event, so holds resolve at stop.
2. Reveal.tsx: opacity:0 until IntersectionObserver / `scrollend` belt; elements
   flung past reveal only at settle; rootMargin -10% bottom reveals late.
3. landing r369 `useReveal`: `data-reveal=pending` armed after mount, flips to
   `in` from IO.

Steps
A. Measure (before): headless Chrome via CDP, 4x CPU throttle, touch swipe
   (Input.synthesizeScrollGesture) and wheel, widths 320/360/390/430/768/820/1024,
   landing + public pages + app shell/student pages (mocked session).
   Pop-in-on-stop detector: MutationObserver + per-frame sampler recording any
   element whose computed opacity/transform/visibility changes within 300ms after
   scroll end; plus frame p95 and frames >50ms per 1000px.
B. Fix: no scroll-end class flips affecting reveals; reveal = compositor-only
   transform/opacity; CSS scroll-driven `animation-timeline: view()` where
   supported, `@supports` fallback = short transition started at intersection;
   IO with rootMargin pre-reveal below fold; elements skipped by a fling default
   visible (never hidden after being passed); no layout-affecting properties.
C. Gates: typecheck, unit tests (fix code, never re-pin), lint, deadcode, size gate.
D. After: same detector, before/after table with numbers; slices delivered to the
   integrator as git bundle (no push). Pixel baselines left to CI.
Budgets: landing p95 <= 24ms at 4x CPU; <= 2 frames over 50ms per 1000px; zero
pop-ins within 300ms after scroll end.
