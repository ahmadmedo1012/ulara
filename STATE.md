# r413 · wave log (rewritten each wave — ≤30 lines)

`main` = `2788d4ae` (Wave 0: r412 promoted) · working branch `world/r413`
Rollback tags: `pre-wave0` = `33087555`.

## Wave 0 — r412 promoted (verified)
- Fast-forward of `wip/r412-slop` (+ its two local commits: focused skip-link
  clears the topbar band; APK meta regenerated).
- Verified: frontend `tsc -b` 0 · `vite build` 0 · landing overlap audit
  (7 widths × 2 themes) 0 findings · booked screenshots `/`, `/auth`, `/about`,
  `/student/dashboard` at 1440 and 390 (light and dark).

## Wave 1 — the hero's interactive mastery path (T1)
- `MasteryPath.tsx` replaces the static «مسار الإتقان» paper card: a native
  range (44px, keyboard, RTL) fills the ring, the station count and the dot
  row; at 20 the card reads «أتممت المسار». Demo label kept.
- `hero-path.css`: tokens only, paper family (tilt + pin dot), no raw colours
  or durations; reduced-motion drops the transitions, keeps the control.
- Verified: tsc 0 · build 0 · funnel unit 17/17 · colour/raw-css/motion gates
  0 · stylelint 0 · built-app smoke 1440/390 on `/` + `/auth` (not blank, both
  auth doors hit, 0 page errors) · keyboard run 12 → 20, hint flips · desktop
  and dark screenshots viewed.

## Open
- Playwright e2e cannot run in this clone: two `playwright` module copies
  («did not expect test.describe()»), pre-existing, not caused by this wave.
- Next: T1 landing rhythm + role narrative, T6 entry-CSS weight, T4 flagship
  screens (atlas first).
