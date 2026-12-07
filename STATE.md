# r397 unified release state

Lane: `wip/r397-lead`
Integration: `origin/design/r397-integration`

## Landed
- V0 portal/H1 clip fix and permanent visual smoke.
- A: hold ring, spline, audio, and WebGL context hardening.
- B: printmaking hero plates and 24-beat twin system.
- D: app/auth empty-state and capture rollout.
- G: stronger engraved Student/Professor/Dean models.
- H: FIELD/DESK/MAP/PLATE/DOOR compositions, measured mean 4.5/5.
- I: Expo/mobile printmaking identity.
- J: PWA, manifest, icons, OG/WebP/JPG, offline plate, CSP.
- Archive: `stars` and `archive/stars-2026-12-07` point to old main `30287a266dd41988e395e6c2148d77d92e3789ab`.

## Verified
- Frontend typecheck passed.
- Frontend production build passed.
- Unit: 37 focused tests passed.
- E2E: 7 visual, experience, and T2 tests passed.
- Funnel/login unit and E2E passed.
- Mobile Jest: 2293 tests passed; contract check passed.
- PWA/brand: 132 assertions passed.
- T2/24-chapter and desktop/mobile visual smoke passed.

## Release blocker
- Repository bundle gate is 882.8 KB gz against 878 KB.
- No ceiling was weakened or raised.
- `main` is intentionally unchanged until F2 passes.

## Evidence
- Gallery: `/home/rh2011/ulara-evidence/r397/gallery/index.html`
- Fidelity: `/home/rh2011/ulara-evidence/r397/fidelity/`
