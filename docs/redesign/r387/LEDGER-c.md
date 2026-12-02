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
- C3 chunked full runs (sandbox-restart-proof, --skip/--take added to clip-audit.mts): 85/85 chunks = PUBLIC 24 routes x 1024/1440/1920/2560/360/390/768 + STUDENT/TEACHER/ADMIN/QUALITY/OWNER x 1280/1920/2560/390, all light+dark, clean+stress. 7724 raw findings -> 83 unique non-low classes, each re-shot tight (DSF 1.5) and read in full-viewport context.
- C3 review verdicts so far: sheet-grain/auth-grain BG_TILE_EDGE = noise texture, no visible seam (demoted). sg-section/table-wrap th+button "cuts" = the scroll viewport of horizontally scrollable tables (visible scrollbar; not defects). Exam-template publish-gate note = REAL (below).
- C3 FIX (eye-confirmed, patch sent): /teacher/exams/tpl_* @390 — .exa-detail-actions `flex:none` kept the strip at max-content so the gated-publish note clipped mid-glyph; fix = `flex: 0 0 100%` inside the existing max-width:700px block (mirrors [data-reserve]). Verified: note wraps in full; clip-audit re-run shows 0 publish-gate findings; stylelint 0 errors.
NEXT: finish eye review (ai-composer CUT_CORNER, badge pf-rowlist, vpc-head, grades/professors table glyphs, tpg-day-head, pdf-toolbar/canvas corners, campus w369, sidebar icon cuts @1920/2560, 2px .content shadow @390); patch only eye-confirmed causes.

## Fix #3 — campus surfaces: clamp .cs-seat grid column (lane C, r387 §3.2)
- Finding: /campus @360 — CUT_GLYPH span.cs-time "09:58" 9px and a.cs-head-link 2px, clipped by div.w369.p369 (page root).
- Cause: .cs-seat display:grid with an implicit auto column; the column sized to the widest child's max-content (155px) instead of the card content box (132px at 360px under the fluid rem root), spilling children past the card edge where the page root clips them.
- Fix: frontend/src/styles/campus-surfaces.css — grid-template-columns: minmax(0, 1fr) on .cs-seat.
- Verify: build OK; live measure shows no clipped cs-time; targeted clip-audit PUBLIC /campus 360+1280 light/dark clean/stress: 0 findings (was 2 classes).

## Lane C closeout — final tally (r387 §3.2)
- Coverage: 85/85 chunks. PUBLIC 24 routes x 7 widths x light/dark x clean/stress; STUDENT/TEACHER/ADMIN/QUALITY/OWNER x 1280/1920/2560/390 x light/dark x clean/stress.
- Findings: 7724 raw rows -> 83 unique non-low classes -> all verdicted by eye (tight DSF-1.5 crops + numeric luminance checks + live DOM chain walks).
- REAL defects fixed (3, patches sent separately):
  1. /teacher/exams/tpl_* @390 — .exa-detail-actions flex strip clipped gated-publish note mid-glyph; flex:0 0 100% in the existing 700px block (ds-core.css).
  2. vpc-head clamp (VideoPlayerChrome.tsx).
  3. /campus @360 — .cs-seat implicit grid column blew out the card; grid-template-columns: minmax(0,1fr) (campus-surfaces.css).
- Probe fixes (2, patches sent separately): scrollbar-gutter-aware canvas (root uses scrollbar-gutter: stable, 10px strip); scroll-clip skip for elements below a designed scroller's viewport.
- Demoted classes (no defect): designed horizontal scrollers (sg-sheet-wrap / table-wrap / inst-rail / leaderboard wrap — scrollbar visible, content reachable), grain noise-texture partial tiles, concentric corner arcs clean at 6x zoom, smooth ambient shadow trims (2px at shell gutters, viewport-edge shadows), animated marquee/roll text, ellipsis by design (bdi), bottom-nav glyph edges.
- Open: none. Lane C review queue empty.
