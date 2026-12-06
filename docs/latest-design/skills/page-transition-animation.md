# page-transition-animation — applied

Scope: SPA route changes (`App.tsx`, `motion.css` page-enter).
Method: the skill's two routes — View Transitions API vs keyed crossfade — evaluated for this SPA.

Findings
1. `view-transition` appears 4 times: the repo evaluated the API and DECLINED it with evidence
   (DESIGN.md r393 motion law: it would need JS around the router and compound with the pinned
   declarative r353/r312 system).
2. The shipped solution is the page-enter travel (8px rung) + crossfade on the route key — the
   skill's fallback, already correct.
3. The skill's Next.js App Router section is N/A (this is a Vite SPA) — its principle (keep the
   exiting tree alive for the exit) is met by the route-key crossfade.

Status: applied; the decline is the repo's own measured decision, recorded not re-litigated.
