# react-view-transitions — applied

Scope: SPA route/state transitions (`App.tsx`, `motion.css`).
Method: the skill's priority table (route change → shared element → enter/exit → reorder) and its
"if you can't say what it communicates, don't add it" gate.

Findings
1. Route change: the repo evaluated the View Transitions API and DECLINED it with evidence
   (DESIGN.md r393 motion law — it needs JS around the router and would compound with the pinned
   declarative r353/r312 system). `view-transition-name` appears once, in that evaluation's seat.
2. Shared element: no cross-route shared element exists; the one candidate (course card → detail)
   would need a persisted name and a route-level manager — recorded as a follow-up, not built.
3. Reorder: no animated list reorder (see gsap-plugins row).
4. Its graceful-unsupported-browser rule is met by the keyed crossfade fallback.

Status: applied; the decline is the repo's measured decision, re-litigating it was not lawful.
