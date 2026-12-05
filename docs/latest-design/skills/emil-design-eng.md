# emil-design-eng — applied

Scope: component interactions (`primitives`, `components.css`).
Method: the philosophy's invisible details — press/hover, popover origin, timing, keyframes vs
transitions, drag details.

Findings
1. Press states exist on every control (`--state-layer-pressed: 8%`), not just hover. Satisfied.
2. Popover origin: sheets slide from their edge, menus from their trigger. Satisfied.
3. Transitions for state, keyframes only for one-shot entrances — the skill's exact split.
4. Tooltip timing rides the token ladder, no per-component magic numbers (gates enforce it).

Status: applied as review; no finding (evidence above).
