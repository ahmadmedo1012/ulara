# r387 lane C ledger (clip and background continuity)

- C1 instrument: `clip-audit.mts` + `clip-audit-probe.js` (attach-only, run vs `vite preview` on :4173). No fix yet.
  First run: PUBLIC lane, 24 routes x 1024/1440/1920/2560 x light+dark, clean fixtures, 192 cells, 17 unique findings after two false-positive corrections (pill radius clamp, per-shape SVG stroke bounds).
  Open candidates (NOT yet verified by eye as defects):
  - `/` `.w369-phone`, `.w369-float-a/b` box-shadow cut 9.6/2.2px at left edge by `.w369` at 1024 only.
  - `/403 /500 /maintenance` `main.nf-shell.nf-sheet` and fixed `.auth-grain` measure x=0..1014 of 1024 in the audit run, not reproducible on a fresh load (clientWidth 1024, grain 0..1024).
  - `.auth-grain` tile 256px repeat leaves a partial tile at the edge (inherent to repeat; grain seam not visible in screenshot).
  - `/` `.w369-roll`, `.w369-marquee` text cuts are animated (intentional motion), demote.
- C1b findings review (by eye + geometry): the `.w369-phone*` shadow cuts are at the viewport edge (host `.w369` starts at x=0), so the clipper IS the screen edge; not a defect at 1024 (screenshot read). The 1014/1024 and 350/360 "ends short" on /403 /500 /maintenance is a constant 10px = the classic scrollbar width of the page scroller; probe now subtracts it (verify with a re-run).
- Phone widths 360/390/768 + stress fixtures, PUBLIC lane: 144 cells, 21 unique findings, all of the above classes; no confirmed real defect yet.
- C2 probe fix (scrollbar-gutter aware): the 1014/1024 "ends short" candidates on `/403 /500 /maintenance` were NOT the classic scrollbar — reproduction (viewport 1024, `/403`): `innerWidth`=`clientWidth`=1024 but body/#root/main layout width 1014, root computed `scrollbar-gutter: stable`. The 10px strip is the reserved gutter, painted with the page background; full-bleed elements reach the canvas edge (1014), which is correct. Eyes: full screenshot + right-edge crop show continuous paper background to the viewport edge, no seam. FALSE POSITIVE. Probe now derives the content canvas (CV_L/CV_R) from the widest root containers instead of raw `clientWidth`, and all edge checks compare against the canvas. Re-run `/403` 1024/1440/1920/2560 x light+dark x clean+stress: BG_ENDS_SHORT and STICKY_BG_NOT_FULL = 0; only BG_TILE_EDGE (grain partial tile, noise texture, no visible seam — demoted by eye earlier) remains.
- C2b runs launched: PUBLIC re-run (24 routes x 1024/1440/1920/2560/360/390/768 x light+dark x clean+stress) + STUDENT/TEACHER/ADMIN/QUALITY/OWNER x 1280/1920/2560/390 x light+dark x clean+stress, all with the gutter-aware probe.
NEXT: read screenshots of every non-low finding from the C2b runs; patch only eye-confirmed defects, one cause per patch.
