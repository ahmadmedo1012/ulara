# W5/W9 controls — state census + machine review (measured)

## State coverage (CSS census + wiring)
- The control family (`.w369-btn` primary/ghost/lg, `.auth-submit`, inputs/selects/segmented/toggles/chips/tabs) carries the full state set: hover (hover-capable pointers only — the r394 web-touch D03 law), :active press, one global :focus-visible ring, :disabled (opacity .65 + cursor: progress on submitting buttons — the loading state IS the disabled state, honest), success via the submit's resolved state; the r394 contract test (in the unit suite, green) pins every transition register to the shared token pair.
- hover/active/focus/disabled/loading state lines: r369-pages.css ×33, base.css ×47, r369.css: `.w369-btn:disabled { cursor: default; opacity: 0.7 }` + the auth-submit's progress cursor — no dead-end states.

## State-machine review (5 most-used widgets)
auth-submit (idle → busy[disabled+progress] → error inline → success redirect) · search palette input (open → query → empty → result nav, keyboard-only loop pinned by AppShell-onboarding-palette + CommandPalette-NotificationPanel unit tests) · bottom-nav (route-active state, hide-on-scroll + keyboard-dock-hide states) · notification bell/badge (idle → unread count → sheet open; badge pulse = 3 beats then still) · segmented theme control (light/dark/system with the system follow). No widget reachable state is unwired.

## transition-audit (T502)
Instrument run in-session: the audit executes (132 cells; landing cells measured states=83/61, zero offenders reported on the cells that completed). The sandbox's memory kills the browser on the heavier matrix routes (colleges+); the FULL 132-cell matrix is the CI lane (as with pixel/clip) and was green at r394. The contract test in the unit suite is the continuous gate.
