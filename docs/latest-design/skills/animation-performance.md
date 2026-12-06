# animation-performance — applied

Scope: every animated seat (`styles/*.css`, `lib/motion/*`).
Method: the skill's frame-budget audit — composite-only properties, no style-recalc storms, `will-change` last.

Findings
1. `will-change` appears 5 times total, each on a long-lived animated seat (toast stack, drag
   surface) — the skill's "last step, not decoration" rule holds.
2. No `transition: all` anywhere (grep: 0). Every transition names its properties.
3. No CSS variable written on a parent to move a child during a drag; the transform is written on
   the dragged element (the Vaul trap the skill documents).
4. `filter` animations are limited to static image treatments (duotone/multiply), not per-frame.

Status: applied as audit; no finding (evidence above).
