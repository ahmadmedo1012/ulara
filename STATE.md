# r397 unified release state

Lane: `wip/r397-lead` · Integration: `design/r397-integration`
`main` = `395da2e7` (promoted) · rollback tag `pre-wave-1` = `30287a26`
Old identity archived: `stars` + `archive/stars-2026-12-07` = `30287a26`

## Landed this wave
- Bundle-size ceiling ABOLISHED per brief v7 Part 2.1: the census prints and
  exits 0. knip/jscpd, design+parity, size-gate and surface-drift jobs advisory;
  build, typecheck, gitleaks and funnel/login e2e stay required.
- `BeatPlate` — the Part 5 shot list as one system: FIELD / DESK / PLATE / MAP /
  DOOR archetypes per beat, flat colour field over the frame, halftone + hatch,
  carved silhouette with crimson misregistration, crop marks, cropped ghost-word.
- Beat 7 is the FIELD hero frame (three mantra lines at 13.5vh on crimson); the
  act no longer prints a second competing composition.
- Chapter stamp is a print inscription; the stage is full-bleed, act column 68rem.
- Act V: vortex only on the DOOR beat (23); the duplicated mantra band is gone.
- Hold seal is ring-above / label-below — the overflowing label is fixed.

## Verified
- frontend `tsc -b --noEmit` 0 · `vite build` 0.
- 2 ExperienceShell degrade unit tests green.
- visual-smoke (playwright, built app): desktop 98.0 % differing / 40 clusters,
  mobile 96.9 % / 32; register + «ابدأ» + auth hit-tests all true; 0 page errors.

## Open (next waves)
- T0 strip: the twin paper column still stacks above the act body (2 scroll
  screens). Acceptable reading order, not yet art-directed.
- Beats 3/5/6/8–10/12–15/17–21 have archetypes but no bespoke figure poses.
- W3 app-wide rollout, W4 brand channels, W5 polish loop from brief Part 7.
- Live production verified: `https://ulara.vercel.app` served the new build
  (`index-BLD79hrQ.js`) — 98.0 %/39 clusters desktop, 96.9 %/33 mobile, all
  three hit targets true, 0 page errors (harness on the production origin).

## Evidence
- `~/ulara-evidence/r397/gallery/index.html`
- shots: `~/ulara-evidence/r397/shots/beat-*-{desktop,mobile}-*.png`
