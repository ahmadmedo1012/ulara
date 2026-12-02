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
NEXT: run clean+stress, all lanes, phone widths 360/390/768; read screenshots for the 1024 `.w369` shadow cut; confirm or drop the 1014px candidate with a resize-free load per width.
