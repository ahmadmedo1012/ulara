# animate — applied

Scope: `frontend/src/styles/motion.css` + `lib/motion/tokens.ts`.
Method: the skill's build order — purpose → tool → properties → curve/duration → interruption → exit.

Findings
1. Purpose is declared per motion seat in the sheet's own comments (feedback / origin / guide / brand),
   which is the skill's first gate. Satisfied.
2. Tool: CSS transitions for state, keyframes only for entrances that never re-fire, WAAPI for the
   counted/choreographed seats. No library. Satisfied.
3. Curve/duration come from the token ladder (`--motion-ease-decelerate`, `--motion-duration-*`);
   `--ease-in` is used only on EXIT halves (button label roll-out), which is physically correct and
   not the "ease-in on entrance" the skill blocks.
4. Interruption: the toast swaps its keyframe for a transition under `[data-dragging]` (measured
   comment at the seat), so a grabbed toast never restarts from zero.

Status: applied as review; no unlawful motion found, nothing added (the skill's "zero lines is a
success" outcome).
