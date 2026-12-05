# gestures — applied

Scope: bottom sheet + swipe-to-dismiss toast (`components/overlays`, `notifications.css`).
Method: track phase 1:1, release phase physics, `touch-action` declared, no library needed.

Findings
1. Track: `[data-drag-phase='active'] { transition: none }` — the sheet is the finger; no spring
   during tracking. Satisfied (this is the skill's exact rule, already at the seat).
2. Release: `--ease-spring-soft` on the release phase only. Satisfied.
3. `touch-action` is declared where it matters: `none` on the drag handle/scrim, `pan-y` on the
   toast (horizontal swipe dismisses, vertical scroll passes), `manipulation` now on `.btn`.
4. The skill's "use a library for sheets" default is overridden deliberately: the repo's sheet owns
   focus, escape and scroll-lock already, so adding Base UI would duplicate behaviour and weight.

Status: applied; 3 extended by the web-design-guidelines commit; nothing else lawful to change.
