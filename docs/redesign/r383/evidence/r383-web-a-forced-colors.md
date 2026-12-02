# r383-web-a — FORCED-COLORS (measurement only, no fixes)

- **Head**: `8c0f3e11` + 2 evidence commits (worktree `/home/rh2011/wt/r383-web-a`)
- **Instrument**: one-off Playwright probe (`forcedColors: 'active'` + `colorScheme`
  per theme), viewport 1280×800, reduced motion; boots its own vite :5184. The STUDENT
  dashboard rides the **e2e fixture corpus** (`tests/e2e/fixtures/mock-transport.ts`
  `installMockApi` + `seedSession(STUDENT_USER)` with the seeded `ulara-theme`) — the
  same hermetic environment as the e2e suites; public pages run guest.
- **Matrix**: 3 routes (/auth, /legal/privacy, /student/dashboard) × 2 system palettes
  (light, dark) = **6 cells**. First run revealed a v1 instrument bug, not an app bug:
  without `colorScheme`, Chromium renders the **light** system palette in every cell —
  the "dark" v1 shots were identical to light. v2 adds `colorScheme: theme` and is the
  record below.
- **Leak checks per cell** (computed-style scan over every element, cap 4000):
  1. `forced-color-adjust: none` (author opt-out of the forced palette)
  2. invisible text: own-text elements whose resolved color vs nearest opaque
     backdrop composite is < 3:1

## Results

| cell | forcedColors | adjust-none | invisible-text leaks | elements scanned | visible text |
|---|---|---|---|---|---|
| /auth light | true | 0 | 0 | 339 | 1,543 chars |
| /auth dark | true | 0 | 0 | 339 | 1,543 chars |
| /legal/privacy light | true | 0 | 0 | 296 | 3,456 chars |
| /legal/privacy dark | true | 0 | 0 | 296 | 3,456 chars |
| /student/dashboard light | true | 0 | 0 | 736 | 1,154 chars |
| /student/dashboard dark | true | 0 | 0 | 736 | 1,154 chars |

**Verdict: 0 leaks across 6 cells — no raw-color bleed, no invisible text, no
`forced-color-adjust: none` anywhere.** Verified visually on the committed screenshots:
the r383 `@media (forced-colors: active)` block in
`frontend/src/styles/components.css` (`.auth-submit`/`.w369-btn` ButtonText boundary +
`:focus-visible` Highlight outline) is doing its job — the auth submit button keeps a
visible seat boundary and every sidebar link on the dashboard renders in the system
link color (yellow/green in the dark palette).

## Screenshots (committed)

- `r383-web-a-fc-auth-light.png` / `r383-web-a-fc-auth-dark.png`
- `r383-web-a-fc-legal-privacy-light.png` / `r383-web-a-fc-legal-privacy-dark.png`
- `r383-web-a-fc-student-dashboard-light.png` / `r383-web-a-fc-student-dashboard-dark.png`

Raw JSON: `/tmp/r383-web-a-probe/forced-colors.json` · probe: `/tmp/r383-web-a-probe/forced-colors.mts`
(repro: `cd frontend && npx tsx /tmp/r383-web-a-probe/forced-colors.mts`).

No defect proven by this step; no code change. NEXT (instrument, not app): the probe is
one-off — if forced-colors becomes a standing gate, promote the scan into a committed
script (tools/ or scripts/owner decision, out of this sub-agent's zone).
