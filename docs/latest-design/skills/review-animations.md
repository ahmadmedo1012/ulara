# review-animations — applied

Scope: the motion layer as a diff (`motion.css`, `components.css` motion block, `notifications.css`).
Method: the ten non-negotiable standards + the escalation triggers, run one by one.

Findings / verdicts
1. Justified: yes, per-seat comments name purpose.
2. Frequency: no motion on keyboard or 100+/day actions (menus, palette, tab content).
3. Easing: entrances ride `--motion-ease-decelerate`; `--ease-in` only on exits. No weak default.
4. Sub-300ms: UI seats ride `--motion-duration-short/medium`; the >300ms seats are the documented
   sheet/modal exceptions.
5. Origin: popovers/sheets scale and slide from their trigger / their edge, never `scale(0)`.
6. Interruptible: toasts and sheets retarget from the live value (see choreograph row).
7. GPU-only: transform/opacity, with `clip-path` used as the documented exception.
8. a11y: 77 `prefers-reduced-motion` blocks across 46 sheets; hover motion gated by
   `(hover: hover)` on the hover-capable seats.
9. Asymmetry: press is faster than release on the press-and-hold seats.
10. Cohesion: one personality (warm academic, crisp), no playful bounce in the shell.

Status: review complete — no block-level finding. Verdict recorded, no code change required.
