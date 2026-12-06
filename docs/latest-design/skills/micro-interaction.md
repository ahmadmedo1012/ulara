# micro-interaction — applied

Scope: buttons, toggles, toasts, drawers (`components.css`, `notifications.css`).
Method: the skill's recipes, translated from Framer Motion to the repo's CSS/WAAPI stack (no
`motion/react` dependency exists — adding one would break the bundle ceiling).

Findings
1. Press/hover/focus feedback: present, token-driven, with an `:active` layer distinct from hover.
2. Toggle: the switch animates its knob with transform, not background-position. Satisfied.
3. Toast: enter + interruptible drag + exit (see gestures row).
4. Drawer/sheet: from the edge, focus-trapped, scroll-locked.
5. Its Framer Motion API is not imported — the same recipes are expressed as transitions.

Status: applied; no new library, no finding.
