# r397 state

Lane: wip/r397-lead
Base: origin/design/r397-integration

## Landed

- Experience overlay now portals to document.body for expActive.
- Body-open state disables GuestReveal clip animation and overlay line.
- Hero h1 now has explicit Arabic word separation.
- Added visual-smoke script and permanent desktop/mobile E2E.
- Added explicit hero-frame treatments for beats 2, 7, and 23.
- Captured all three hero frames at 1440x900 and confirmed zero horizontal overflow.

## Verified

- Harness: desktop/mobile both pass 12.7%/39.5% differing pixels and 44/37 clusters.
- E2E: 2/2 visual-smoke tests pass against port 5317.
- Experience E2E: 2/2 journey and reduced-motion tests pass serially.
- ESLint: changed source files pass; test file is intentionally ignored.
- Typecheck: blocked by existing missing @hookform/resolvers/zod exports in shared dependencies.

## Resume

- Run existing r397 E2E smoke, apply bundle gate advisory, then first F2 wave.
