# mobile-native — applied

Scope: the web app on a phone (`index.html`, `base.css`, `layout.css`).
Method: the skill's platform-layer checklist.

Findings
1. `100dvh` used 17 times, no `100vh` boxes — the iOS chrome bug cannot bite.
2. `safe-area-inset` used 20 times (notch/dock padding on the shell and sheets).
3. Tap highlight killed at the document root; the 300ms delay removed on controls this branch.
4. Inputs: 16px floor on touch (`fix(web-touch): D02` on main) prevents iOS focus zoom.
5. Sticky hover: hover motion is gated behind `(hover: hover) and (pointer: fine)`.
6. Status bar / theme colour: `manifest.webmanifest` + `color-scheme` scoped per theme.

Status: applied as audit; one control-layer fix landed (touch-action); rest verified.
