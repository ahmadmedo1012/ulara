# improve-animations — applied

Scope: whole app motion inventory, as the skill's audit-then-plan workflow.
Method: survey → priorities → implementation plans for a cheaper executor.

Audit output (the skill's deliverable, condensed; the full plan is the B2 review rows)
- P1 (block-level): none found — the ten standards hold (see review-animations row).
- P2: the button label roll runs ~480ms (`--t-slow`) on hover, above the 300ms UI budget; it is a
  documented the-reference-dual-label decision and the cell is pixel-pinned, so it stays.
- P3: the admin feedback screenshot (`owner.css` `.fb-shot`) has no reserved box — a lazy image of
  unknown ratio. The fix would add empty space on a rare surface; recorded, not implemented.

Status: audit written; P1 empty, P2/P3 recorded as owner-level decisions. No source change
(the skill is read-only by design).
