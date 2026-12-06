# taste-skill — applied

Scope: landing page seats (`pages/LandingPage.tsx`, `styles/landing/*`).
Method run: the skill's house rules 1-9 used as a checklist; its "one system" rule.

Findings
1. Rule 3 (one section per screen) is the repo's own seat contract — `AGENTS.md` §4 lists nine
   seats, each with its own sheet and E2E geometry pins. Satisfied.
2. Rule 4 (equal left/right edges) is pinned by the clip audit (`docs/redesign/r387/clip-audit`)
   which reads zero real findings across 18 routes.
3. Rule 5 (hover micro-animations, press states) rides the token ladder in `components.css`;
   no tilt, no carousel, no timed tabs — the skill's prohibition holds.
4. The skill's own art direction (its reference photography, its shader allowances) is NOT
   imported: BLOCKED-BY-LAW, AUTHORITY.md "identity may not be replaced" + zero-trace rule.
   Heavy demo assets stay local (see UI-SKILLS-NOTICE.md).

Status: method applied; 1-3 satisfied by evidence; 4 recorded as law conflict.
