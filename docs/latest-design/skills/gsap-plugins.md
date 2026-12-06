# gsap-plugins — applied

Scope: plugin-shaped needs — Flip (layout moves), Draggable, SplitText (word masks).
Method: check each need against what the repo already achieves without a plugin.

Findings
1. Flip: not needed — no list reorder animation exists (and adding one would need a shared element
   transition, declined with evidence in DESIGN.md r393).
2. Draggable: the sheet/toast drag is hand-built on pointer events with `data-drag-phase`
   (1:1 track, spring release) — the plugin's exact contract, already owned.
3. SplitText: the word-mask reveal exists as `mask-word-rise` keyframes in `motion.css`.

Status: every plugin need is met in-repo; no install (bundle law).
