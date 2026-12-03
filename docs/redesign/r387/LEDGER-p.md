# r387 lane P ledger

- P1 landing nav: backdrop blur removed on coarse pointers (frames>20ms/1000px 6.2-8.3 -> 2.8-4.2). Merged ad46461-era.
- P2 landing: auth/register chunk warm-up only in idle tasks and never mid-scroll (longtask 96-116ms -> 0). Merged.
- P3 shell: Topbar `.scrolled` toggled by DOM class, not AppShell state (/student/dashboard 4x CPU, longtasks per run 2 (80ms) -> 0, one run 50ms).
- Measured fine (4x, Pixel 7, short pages): /about /help /colleges /auth p95 16.8ms, 0 longtasks; /admin/users p95 16.7ms.
- Instrument note: CDP synthesizeScrollGesture(touch) is a no-op in headless chromium; scroll-perf drives dispatchTouchEvent.

- P4 shell topbar: leftover backdrop blur (base.css) removed behind solid --surface (/student/dashboard 4x: frames>20ms/1000px 36-42 -> 18-29).
- P5 topbar notif badge pulse: infinite -> 3 beats (after the beats end, same route: 3.5, 16.8, 4.6 vs 36-42 originally; with infinite pulse 15/7 vs 33/17 when disabled).
- Tried and dropped (no measured gain): ScrollSpine window-progress hook disabled when an element scroller is live.
NEXT: other student/teacher/admin routes with long settle, 6x run, WebKit/Firefox, landing onscroll forced layout (~15ms, intermittent), useScrollRestoration scrollTop read self-time (~260ms/8 swipes in CPU profile, forced layout attribution unproven).
- Tried and dropped (A/B interleaved, landing, 6x, 2500px/s, 2 runs each): IntersectionObserver-gated useScrub. base 20/31 frames>20ms per 1000px, longtasks 4/5; gated 28/29, longtasks 8/10. No gain.
- Measured (4x unless noted): onscroll ~15-25ms forced layout on landing was the probe itself (fixed). Real remaining landing forced layout: useScrub `tick` (rAF) 17-22ms at 6x.
- 6x shell before/after (interleaved, /student/dashboard, base d490e5f vs +P3/P4/P5): frames>20ms per 1000px 64.2/64.7 -> 48.6/45.7; longtasks 6/5 (203/147ms max) -> 1/0 (62/0ms max).
- /colleges/leaderboard 2.14, /student/exams short scroll fine, /student/online-exams/exm_e2e_quiz3 intro does not scroll (0px at 412x915). Runner after start and sheets/dialogs: NOT measured.
- WebKit cannot launch here (libgtk-4, libevent-2.1, libgstcodecparsers-1.0, libavif.so.13 missing). Firefox: landing p50 50.7ms, /help 16.7ms.
NEXT: shared read-first ticker for landing scrub/band reads (A/B), exam runner after start, sheets/dialogs scroll.
- Trace (invalidationTracking, landing, 10 swipes): top style invalidations are the rail-fill inline transform write from scrollEngine `read` (269), band-body Animation (258), marquee track (123), paintRoad inline style (81, also Layout of road halo/dot circles 81 each).
- Tried and dropped: rail fill via `animation-timeline: scroll(root)` (no per-frame JS write). Interleaved A/B, landing, 6x, 2500px/s, 3 runs each: current 4.8/5.7/4.5 frames>20ms per 1000px, native 8.5/13.3/8.8 (Scripting ms/s 89-95 -> 72-86). Worse in frames; not shipped.
NEXT: paintRoad (road band) writes per frame cause SVG Layout; try batching it; exam runner after start; sheets/dialogs.
- Drawer scroll (More opens .sidebar-nav, 456px of travel), /student/dashboard 4x, interleaved: base d490e5f frames>20ms per 1000px 27.6/28.9 (p95 33.4) -> current 3.6/3.6 (p95 16.8). scroll-perf.mjs gained --click and --scroller.
- paintRoad (--p custom property on the road) causes per-frame SVG Layout in the road band while on screen; not changed (needs a transform-based redesign of the road, no measured frame cost isolated).
NEXT: exam runner after start (needs click-through in the instrument), dialogs other than the drawer.
- Exam runner after start (stubbed 30-MCQ attempt via --exam-start, 11121px tall, 4x, 1500px/s): 33.6-47 frames>20ms per 1000px, p95 50, 7-9 long tasks 40-138ms (React scheduler), Scripting 247-270 ms/s. Rejected as the cause by interleaved A/B (no-op'd, runner 3000px scroll): setCurrentQid in OnlineExamsPages (43.3 vs 44.2-47), the useScrollRestoration scrollTop read (39.2 vs 40.0). CPU profile top self time: useElementScrollProgress `read` 353ms and restoration `onScroll` 324ms (forced layout on a tall tree), then React render. Invalidation trace: rail-fill inline write 268, oex-qmap-dot transitions 163+163, notif badge pulse 122+70.
NEXT: runner cause unattributed; try the runner with the ScrollSpine element progress disabled (A/B), then retest final main after integrator push.

## Final section (lane P, measured; Pixel 7 profile, 4x CPU, mock sessions, interleaved A/B, 1-core box so every number is a range of 2-3 runs)

Budget lines: p95 frame delta <= 24 ms; <= 2 frames > 50 ms per 1000 px. p95 is a coarse step statistic (16.7 / 33.3 / 50), so it flips with one or two janky frames near 5%. Static control page (19185 px, no JS): p95 16.7-16.8, so 33.3 is not a harness floor. Frames are collected only after settle and click, during the scroll.

### Proven fixes (all merged or sent as patches)
| Fix | Before -> after |
| --- | --- |
| Landing nav backdrop-filter removed on coarse pointers | frames >20 ms per 1000 px 6.2-8.3 -> 2.8-4.2 |
| Landing auth/register chunk warm-up on idle tasks | 96-116 ms long task -> 0 |
| AppShell topbar `.scrolled` as DOM class, not React state | /student/dashboard long tasks 2 x 60-80 ms -> 0-1 |
| Topbar blur removed, notif badge pulse 3 beats | /student/dashboard 36-42 -> 3.5-16.8 slow frames |
| 6x shell A/B (base d490e5f vs current) | p95 64.2/64.7 -> 48.6/45.7; long tasks 6/5 (max 203/147 ms) -> 1/0 |
| Drawer scroll (.sidebar-nav) | 27.6/28.9 -> 3.6/3.6 slow frames |
| Exam runner question cells memoized | Scripting 186-187 -> 146-158 ms/s (-20%); long tasks 3/0 -> 0/0 |
| Owner live pulse and health dots pause while scrolling (.is-scrolling) | /owner/dashboard slow frames 18.8, 24.1, 15.9 -> 2.5, 1.2, 6.9; Rendering 159 -> 34 ms/s |
| Empty-state icon wiggle pauses while scrolling | /institution/quality slow frames 6.3 -> 4.0; Rendering 79 -> 49 ms/s |

### Tested and dropped (no gain above noise)
- useScrub gated by IntersectionObserver; rail fill via animation-timeline: scroll() (worse, 8.5-13.3 vs 4.5-5.7 slow frames); ScrollSpine window hook off when an element scroller is live.
- Landing useScrub scrollY read in the scroll event instead of the rAF tick (6x: 11.8/5.0 vs 5.7/5.3); no forced layout entry in LoAF in any run.
- Exam runner: setCurrentQid IntersectionObserver state off; useScrollRestoration scrollTop read off; ScrollSpine off; CoordReadout off; all three scrollEngine readers off (20 vs 29 slow frames in one set, not reproduced in the quiet state); grain/frame/backdrop hidden (Paint ms/s unchanged, 118-124 vs 124); sticky .oex-bar made static; card/choice shadows and transitions off.
- /owner/ai reveal-rise: duration 150 ms, will-change opacity/transform (21.6/23.6 base vs 19.9/23.2 and 22.8/14.1).
- /owner/dashboard heartbeat: will-change and contain: layout paint style on the dots (25.7/38.0 and 36.8/42.1 vs base 34.3).
- WebKit: cannot launch here (missing libgtk-4.so.1, libevent-2.1.so.7, libgstcodecparsers-1.0.so.0, libavif.so.13). Firefox relative run (wheel, no throttle): landing p95 83-99 ms, 16.6 slow frames; /about 5.0; /help 0.2; CSS A/B on landing found no single cause.

### Open: exam runner p95
Runner (30-MCQ stubbed attempt, 11121 px): quiet box p95 16.8 / 33.3, slow frames 3.7-7.2 per 1000 px, gt50 0-0.33, no long tasks, Scripting 102-109 ms/s; noisy box p95 50, 42-45 slow frames. Per-commit counts (--commits): 296 commits in a 12.6 s scroll; ScrollSpine and CoordReadout re-render 257x, ExamTakerPage 27x. Trace categories (ms/s): Scripting 102, Rendering 37, Layout 6, Paint 106, Composite 70; the control page is 4/0/0/4/0. Candidates tested and not proven are listed above. Native paint and composite exceed scripting on the runner; no single cause isolated.

### Route sweep (main + patches, p95 / slow frames per 1000 px; gt50 <= 2 on every row)
- Teacher, admin, quality, owner, institution, student routes: 16.7-16.8 p95 on all rows except repeat-noise rows (/admin/dashboard, /teacher/community, /student/calendar, /student/skills all fell to <= 6.8 on repeat).
- Open above 5 slow frames: /owner/ai 24-29 (reveal-rise partial, animations-off 6.6-9.5), /owner/governance 16-28 (reveal-rise only animation), /institution/quality 4-9 (wiggle patch above).
- Desktop 1440 x 900: / 13.4 (12.5 with --anims; only infinite loop is w369-marquee-rtl; marquee off: 4 interleaved pairs, base avg 12.4 vs off avg 8.9 slow frames, gap shrank from -6 in pairs 1-2 to about -1 in pairs 3-4, Paint ms/s unchanged; not proven, not patched), /colleges 14.2 first run, 4.4 on repeat, /about 5.3-5.7, /auth 0.5, /competitions 0.8, /colleges/leaderboard 0.
- /student/messages with a seeded 100-row list (scroll-perf --stub '**/api/v1/messages**=FILE'): 14923 px, p95 33.3, 7.0 and 8.7 slow frames/1000px, gt50 0, no long tasks, Scripting 169-179, Composite 150-160 ms/s; no infinite loops; cause not attributed. /student/catalog: mock catalog fixture is an empty list with an unknown row shape, not measured.

### /student/messages (seeded 100 rows), tested and not proven
Commits: only CoordReadout and ScrollSpine re-render (272 of 273). ScrollSpine off: Composite 110 -> 1-6 ms/s, Scripting 216 -> 150-155; CoordReadout off: Composite unchanged (100-113). Rail hidden: Composite 103 -> 2, slow frames 8.5 -> 1.2 (n=1). No effect: chip hidden, will-change on the fill, contain: strict or a forced layer on the rail. Compositor-driven fill (scroll-timeline on .content): Composite 2-4 but slow frames 11.5 and 50 vs base 4.5 and 3.5 in the same session (worse). Composite ms/s does not predict slow frames here (quiet-box base 3.5-4.5). No patch.

## r387 P lane — exam-runner bisect (lane-p5, 2026-12-02 21:30-22:00 UTC+2)

Harness: scroll-perf.mjs, STUDENT, /student/online-exams/exm_e2e_quiz3, exam-start, cpu 4, speed 1500, maxpx 3000, dist-b = minified main 4eca76f. Row = [totalPx,p95,gt20/1000px,gt50/1000,LT,Scripting,Paint,Composite]. All arms gated on totalPx 11121 (fixed-dock arms 11019-11313, noted). Box noisy: base slow frames 22-34 across the session; only interleaved arms compared.

### Stage table (hide one subtree, --css visibility:hidden)
- base ×8: p95 33.4 (one 50), slow 22-34, Paint ~141-148, Composite ~103-121
- S4 all (.oex-sec,.oex-bar,.oex-submit-bar) hidden ×2: 16.8, slow 2.0 — P95 FIXED (bisect endpoint only)
- S1 .oex-sec hidden: 33.4/21, Composite 104→51 → question list holds ~50 Composite
- S2 .oex-bar hidden: 33.4/18.8, Paint 141→52 → bar holds ~90 Paint
- S3 .oex-submit-bar hidden alone: 33.4/26.2 — masked by 1+2
- S6 .oex-qmap hidden: 33.4/19.7, Paint 52 → qmap = the bar's whole paint cost
- S7 .oex-time-rail hidden / shell chrome hidden / qmap overflow-x removed / bar translateZ(0) / bar will-change: no effect
- only-submit (qmap+sec+timerail hidden, submit sticky): 33.3/6.7-7.0 ×3
- only-timerail (qmap+sec+submit hidden): 16.8/2.2-2.5 ×2 → P95 FIXED

### Cause 1 — qmap dot transitions (Paint)
transitionrun probe (new --transitions flag in scroll-perf.mjs): during scroll ONLY dot transitions fire — border-color+color on button.oex-qmap-dot and .current, 16 events each (the IO current-question ring moving). `.oex-qmap-dot{transition:none}`: Paint 145→60-65, slow 33→14-18. p95 stays 33.4.

### Cause 2 — per-frame React renders (Scripting/commits)
--commits (unminified build): 262 commits per scroll: CoordReadout 262 + ScrollSpine 262 (useElementScrollProgress steps=0 on non-indexed pages → setP every rAF frame). ExamTakerPage 29 (Clock 1/s). CoordReadout is display:none ≤920px but still re-renders per frame.

### Cause 3 — .oex-submit-bar bottom-sticky (native main-thread scroll path)
Isolated: sticky 33.3/7.0 vs static 16.8/1.83 vs fixed 16.8/2.17 (interleaved repeat sticky 33.3/7). CPU profile on sticky arm: (program) 7213ms, no JS fn >300ms → native scroll work, not React. Fixed-dock keeps the UX; needs +102px bottom padding compensation (totalPx 11019 vs 11121).

### INVALID arm discovery
`*{animation:none}` "passes" (16.8/3.5 ×2) are ARTIFACTS: motion.css:587-624 documents that .page-transition-inner::before/::after with no animation revert to translateY(0) = an opaque full-viewport var(--bg) cover (z 240). The page scrolls under an opaque sheet; content painting is culled. Same caveat poisons any `animation:none`-on-strips arm. Valid passes so far: S4 hiding (bisect only), submit-bar static/fixed (isolated).

### Open
- Full-page combined fix not yet proven. Arms that each fix their own metric (dots-notrans → Paint 60; spine/coords display:none → Composite 9; submit fixed → 16.8 isolated) have not been combined into one interleaved full-page A/B.
- noanim4 (dots off+spine/coords hidden+pulse off): 33.3/6.5-7.7 — slow frames down 4x, p95 still 33.3 (threshold needs ≲4/1000px). Residual unidentified; transitionrun probe shows nothing else firing; suspect noise or per-frame commits.

### Combined arm (dots transition:none + submit fixed dock + .ula-spine display:none), interleaved
- combo2: 33.3/5.5 [11019] ; base9: 33.4/23.2 ; combo2b: 16.8/3.83 [11019]
- Composite 9-8, Paint 46-52 in both combo arms. p95 straddles the 16.8/33.3 step at slow ≈ 4-5/1000px: on the boundary, not yet proven. CSS display:none removes spine paint/composite but NOT the 262 CoordReadout/ScrollSpine commits — the source fix (quantize steps=0 path / skip hidden CoordReadout) should cut Scripting ~40-60ms/s more.
- Next: source-patch (a) scrollEngine useElementScrollProgress quantization for steps=0, (b) CoordReadout skip-render when hidden, (c) oex-submit-bar fixed dock with padding compensation, (d) qmap-dot transitions scoped off during scroll (.is-scrolling). Rebuild dist, interleaved A/B each, then combined, ≥3 repeats of the decisive pair.

## Combined-fix A/B (lane-p5 commits 2bc73ab..399c5f6 vs clean main 4eca76f build)
Interleaved, no CSS overrides, exam runner phone 4x CPU. [totalPx,p95,gt20/1000,gt50/1000,LT,Scripting,Paint,Composite]
- B5 [11121,50,41.83,1.5,4,224,134,106] / C5 [11121,16.8,1.5,0,0,55,28,4]
- B6 [11121,50,41.17,2,3,223,138,111] / C6 [11121,16.8,0.83,0,0,54,27,5]
- B7 [11121,50,41.17,2.33,3,228,127,108] / C7 [11121,16.8,1.67,0,0,53,27,6]
Budget p95 ≤24, ≤2 frames >50/1000px: MET (16.8, 0 frames >50). typecheck (tsc -b) exit 0. Fixed-dock visuals verified by probe (bar rect y=775 = vh-78-62) and screenshots at 390 light/dark mid+end and 1440 light/dark end; crops sent to main for the integrator. Patches 0001-0004 (/tmp/patches17) sent to main 22:17.
NOTE: vite preview outDir needs --emptyOutDir on rebuilds — stale hashed CSS survives otherwise (found: dist-c held old+new index CSS).

## Task 2 start — /owner/ai baseline (main 4eca76f, phone, 4x CPU, settle 2500)
[1245,66.7,76.76,12.03,9,221,35,37] — totalPx only 1245 (short page: per-1000px stats noisy).
animsDuring: reveal-rise @ section.sg-section 259 samples (+59 pad-none variant) — reveal-rise animations fire through the whole scroll (IO-staggered section entrances), each fill-both held. pt-open/page-enter/topbar-in counts are fill-both-finished noise (the sampler counts finished fills).
Tried in earlier phases (unproven): 150ms duration, will-change opacity/transform.

## Task 2 — /owner/ai attribution (22:28)
Baseline (patched dist-c, phone, 4x CPU, settle 2500): [1155,66.6,72-76,7.5-13.9,8-12,159-165,36-39,38-45]; p50 33.3, p99 100.1, cls 0.014, longtaskMax 576. totalPx ~1155 (short page; p95 ≈ 2nd-worst frame — coarse).
Reveal-rise DISPROVEN as the cost: R1-off ([data-reveal] animation/opacity/transform killed) 50.1/75.1 vs base 66.6/76.2 — slow-frame share unchanged; R2 distance-0 no change.
Attribution: (a) TanStack Query notifyManager setTimeout callback 538-576ms @4x with forced 119-124ms (query-Cux6u9oC.js pos 22490; trigger unnamed — suspects: 15s owner refetchInterval / page mutation); (b) Chart.js animator rAF loop during scroll (charts chunk _refresh/_update, repeated 51/27/21ms samples, _running never clears; page has react-chartjs-2 Bar+Line, mount animation may overlap the scroll); (c) (program) 6153ms CPU-profile native time vs ~286ms/s attributed — partially unattributed. React commits during scroll ≈ 14 (P1/P2 hold). Charts off arm (.recharts-wrapper display:none): no change (66.6/73) — chart.js DOM hidden does not stop the JS animator; raster not the cost. nofx arm (backdrop-filter/filter/box-shadow off): no change (66.6/70.9).

## Task 2 — /owner/ai: reduced-motion variant + chart-grid arms (22:32)
New harness flags: topScripts now carry loaf startTime t; --rm 1 emulates prefers-reduced-motion.
- The 582-610ms "query notify" long task lands at t≈3.7s (≈1s into the scroll), SAME loaf as the first chart.js animator tick: it is the charts' FIRST animated mount/update after the lazy chunks + data arrive (chart.js canvas setup + 124ms forced layout inside the notify callback). Under --rm (chartAnimation()→false) the task VANISHES: longtasks 14→1-2, longtaskMax 582→56, slow frames ~72→57-64, p95 66.7→50. Chart.js animator rAF re-arms through the whole scroll without --rm (samples at t=3.7, 6.8, 6.9, 7.0s).
- .owner-ai-chart-grid{display:none}: NO effect (66.6/62.7, 66.7/74.3) — chart DOM removal doesn't stop the JS animator and isn't the residual cost.
- Residual after --rm: p50 33.3/p95 50 — every frame ~33ms with only ~285ms/s attributed in trace buckets; ~70% of frame time is untraced native work (raster/GPU on the 1-core box?). NOT reveals, NOT backdrop-filter/filters/shadows, NOT the chart DOM.
Open: the residual 33ms p50 needs a real trace (CDP Tracing with raster/devtools categories) — the LoAF/category map can't see it. Fix candidates for the proven part: chart.js animation gate tied to scroll-in-progress, or deferring chart mount past first scroll; the 582ms task is a budget "scroll-handler long task" violation regardless.

## P5 — /owner/ai residual: sheet-grain mix-blend-mode (2026-12-02 ~22:55)

Attribution (new --trace flag, toplevel/cc/gpu/viz cats, dist-dev): viz-thread
`SoftwareRenderer::DoDrawQuad` ~650 ms/s (9.4 s run) vs main-thread buckets
~285 ms/s — the "untraced native ~70%" was full-viewport software re-blend of
the fixed grain film (`mix-blend-mode: multiply`).

Arm isolation (dist-c, 3 pairs each): `*{background-image:none}` p95 66.6->50
(3/3); `.topbar{backdrop-filter:none}` no change (3/3);
`.sheet-grain{mix-blend-mode:normal}` p95 ->50 (3/3). Live-page census found
exactly two background-image elements: .sheet-grain (390x844) + a 24x16
sidebar swatch.

Fix 92f0e7e: multiply baked into the film's background stack
(bg-color var(--bg) + tiles + background-blend-mode: multiply,normal) —
backdrop is only the shell's opaque paper, so pixel-identical except the 1px
0.4-alpha dots under the noise; rasterizes once, cached. r319 gate props kept.

Patch A/B (dist-c vs dist-d, /owner/ai, 4x CPU, phone, 3 clean pairs; d2/d4
discarded totalPx=181): p95 66.8/66.7/66.7 -> 50.1/50.1/50.0;
gt50 14.8/11.2/10.8 -> 5.8/5.4/2.7; longtasks 9/10/9 -> 5/4/0.

Residual p95 50 = Chart.js mount/animator share (reduced-motion arm earlier:
66.7->50; causes stack). Open: chart animation variant; visual eye crops.

## P6 — /student/messages rail Composite: quantised rail writes (2026-12-02 ~23:15)

Attribution (CDP --trace, dist-e, 100-row stub): Layerize ~116 ms/s inside
RunPaintLifecyclePhase ~137 ms/s, driven by useRailFill's unquantised scaleX
write per rAF scroll frame (spine off -> 1-6; known from phase 1).

Fix 2ff42f3: quantise to 64 steps + unchanged-step guard in useRailFill.
Line kept (constraint): mid scaleX 0.469 (=30/64 at 7000/14935), end scaleX(1),
top-strip crops identical to baseline.

A/B (dist-e vs dist-g, /student/messages, 3 clean pairs; e3 discarded
totalPx=102): Composite 126/109/112 -> 13/13/12; p95 33.3/16.8/33.3 ->
16.8/16.8/16.8; gt50 0.33 -> 0; longtasks 2/2/1 -> 0. Budget met.

Gates: tsc PASS, parity 201/201, colors PASS, raw-css PASS, motion PASS.

## Stacking check (2026-12-02 ~23:01, dist-e, /owner/ai, 3 pairs)
P5 alone p95 50/50; P5 + --rm arm (chart animation off): p50 16.7, p95
33.4/33.4/33.4, gt50 0, longtasks 1. Causes stack 66.7 -> 50 -> 33.4.
Shippable chart-side variant still open: gate chartAnimation() on
.content.is-scrolling so a mid-scroll 30s-refetch update renders instantly.

## /owner/ai residual hunt (2026-12-02 ~23:30, dist-e = main-2ef144dc + lane)

P7 FAILED (reverted): chartAnimation() gated on .content.is-scrolling +
OwnerAiPage options rebuilt on data. 3 clean pairs p95 50->50, gt50 no
separation. Charts are static mid-scroll; the gate never fires in-window.

--anims during scroll: reveal-rise @ section.sg-section active ~constantly
(232/80 sample ticks + 53 on the pad-none variant) — sections reveal as they
enter the viewport. Also pt-open-top/bot, page-enter, ulara-badge-in,
ulara-topbar-in report playState 'running' through the whole scroll
(fill-both/delay family — suspects for held compositor cost, not yet armed).

Reveal-instant arm (`section.sg-section{animation:none!important;opacity:1;
transform:none}` — scoped to dodge the pt-strip trap): 3 clean pairs,
gt50/1000px 7.1/6.2/4.1 -> 3.7/3.1/2.9; p95 66.6->50 once, flat twice
(p95 coarse at totalPx ~1200). PARTIAL. Source fix proposal pending parent:
reveals resolve instantly while .is-scrolling.

Batch-13 rebase: P5 CSS already on main (84372ed dropped to the --trace
hunk = P5b); integrator's P3 carries the 84px reserve (2266ff5 skipped).
Flake note: baseline runs on cold preview starts died with totalPx=193 4x;
a curl warm-up before the first run fixed it.

## P8 (built, delivered) + pt-strip/page-enter arm (weak)
- P8 reveal-instant while .is-scrolling: PARTIAL per owner's condition. /owner/ai 4 pairs p95 flat 50->50 x4; gt50/1000 sum 17.7 -> 13.9 (~21%). /owner/system 2 pairs: no regression (p95 33.2/33.3 -> 16.8/33.4, gt50 0/0 -> 0.95/0.95). Eyes 390/1440 x light/dark: no pop. Gates 4/4 PASS. Commit aa4b20d, queued batch 15.
- P5b rebased on eac0f35a (batch 14) -> 8cf85f0, three-way clean; message rewritten to instrument-only. Gates 4/4 PASS (parity now 201/201 on main).
- pt-strip + page-enter arm (/owner/ai, 4 clean pairs; B3/B4 discarded totalPx=193):
  arm = .page.r305ao{animation:none} + pt strips forced to held to-state (translateY(-101%)/(101%)).
  p95: 50->33.4, 50->50, 50->50, 50.1->50 (moved 1/4).
  gt50/1000: 1.64/4.11/4.44/5.32 -> 2.47/2.47/2.47/2.22 (sum 15.5 -> 9.6, ~38%, but pair 1 went backwards).
  longtasks: 2/6/6/5 -> 2/2/3/4 (sum 19 -> 11).
  VERDICT: weak partial, same class as P7 - do NOT build. The fill-both/delay family holds
  some main-thread cost during scroll but p95 does not move; not a one-cause patch.

## Route-family coverage: leaderboard PASS, More-sheet PASS
- /colleges/leaderboard, guest, 80-row stub (--stub, 23542px page), 4x CPU, 3 runs:
  p95 16.8/16.8/16.8, gt50/1000 0/0/0, gt20/1000 2.2-4.0, longtasks 0, CLS 0. WITHIN BUDGET. No fix.
- More-sheet drawer (.sidebar-nav, 275px scroll, role OWNER, phone):
  over /owner/ai behind: uniform p50 33.3/p95 33.4-50 - every frame 2 vsyncs.
  Arms ALL FLAT: scrim off, will-change promotion, icons off, radius off (p95 33.4 each).
  Attribution: same drawer over /owner/system behind: p50 16.7, p95 16.8, gt20/1000 0.
  The elevation is the /owner/ai quad stack re-composited per frame under software raster
  (viz DoDrawQuad 1134ms/run on the trace) - the known /owner/ai residual that P5 (merged)
  and P8 (partial, merged) already address, NOT a drawer defect.
  The drawer scroll itself is WITHIN BUDGET. No patch.
- Harness: scroll-perf.mjs already had --click/--scroller (sheets) and --stub (seeded lists);
  no instrument changes needed.

## 6x before/after: d490e5f vs current lane (instrument: CURRENT scroll-perf.mjs for both)
- METHOD FIX: d490e5f's own scroll-perf.mjs has no --role/--stub support and its scroll
  probe reads scrollY in a scroll handler (the skew it later fixed) - runs used the CURRENT
  instrument against both builds. Base app routes need settle 5000 + double curl-warm at 6x.
- /owner/ai: NOT COMPARABLE - the page is a different build at d490e5f (2829px guest-era vs
  1167px now). Reported as not comparable, not a result.
- Landing (public, same page), 6x, 2500px/s, 3 base + 2 lane: p95 50 flat both (coarse step);
  gt20/1000 base 33.2/20.3/26.2 vs lane 20.8/21.3 (mild gain); gt50 ~2 both. No regression.
- /student/messages rail (100-msg stub), 6x, 2 pairs: p95 66.7/66.6 -> 33.3/33.3;
  gt50/1000 11.8/10.7 -> 0.58/0.08; gt20/1000 58.2/58.9 -> 10.1/11.5; longtasks 43/29 -> 4/0;
  Composite ms/s 128/126 -> 17/19; Scripting 214/218 -> 104/107. (Heights 13455 vs 14935 -
  page evolved; same real page, 100 rows.)
- Exam runner (/student/online-exams/t_perf, --exam-start 30 MCQ, .oex-begin-actions click),
  6x, 2 pairs: p95 100/100 -> 16.8/16.8; gt50/1000 22.2/20.5 -> 0.17/0; gt20/1000 69.2/69.0
  -> 3.7/3.0; longtasks 88/80 -> 0/0; Scripting 278/282 -> 68/68; Composite 119/104 -> 6/5.
  BUDGET MET AT 6x on the runner (p95 <= 24, <=2 frames >50/1000px, 0 scroll-handler longtasks).

## Full checks (lane-p5 at de7958e)
- npm --prefix frontend run typecheck: PASS (tsc -b --noEmit, 0 errors).
- scripts/brand/zero-trace.sh: PASS (zero retired-identity trace).
- vitest shards on patched areas: tests/motion/* + r305-shell-css-contract + r308-interaction:
  11 files, 125 tests, ALL PASS.

## Lenis gating verified (brief section 0)
- Gate: matchMedia('(pointer: coarse)') sheetLenis.ts:100-106, applied :270; RM gate too.
  syncTouch: true (line 81) makes the gate load-bearing (JS touch scroll when ON).
- Emulated prod build: iPhone 13 + Pixel 7 contexts -> pointer:coarse, no data-lenis-on,
  no __ulaLenis handle. Phones scroll natively. (WebKit cannot launch here; iOS check is
  Chromium emulation + documented WebKit behavior.)
- Residual edge (not a phone): iPadOS desktop-class Safari (pointer:fine) and touchscreen
  laptops get Lenis + syncTouch on touch hardware. Candidate (any-pointer: coarse) extension
  reported to parent as a design call - no patch.

## Lenis touch-gate widened (built on parent's decision)
- coarsePointer() now (pointer: coarse) OR (any-pointer: coarse) - 27ffe3a. RM gate kept.
- TRADEOFF (owner's call via main): touchscreen laptops lose the wheel/trackpad glide too;
  native scroll is never choppy, the complaint being fixed is choppy touch scroll.
- Emulation on the prod build: iPhone 13 off, Pixel 7 off, iPad desktop-class profile off,
  CDP touch-laptop off, desktop mouse-only Lenis RUNS. Chromium emulation cannot produce
  fine-primary + coarse-secondary (touch emulation flips primary to coarse), so the
  any-pointer branch's distinct case rests on media-query semantics; superset clause only.
- Gates 5/5 PASS (tsc, parity 201/201, colors, raw-css, motion-tokens); vitest 91 passed.

## Route-family coverage wave 2 (4x phone, current build)
- PASS: /auth (p95 16.8), /help (16.8), /student/dashboard (16.8), /student/courses (16.7),
  course page /student/courses/offr_e2e_algorithms (16.8; one 33.4 run = noise),
  lecture /student/lectures/lec_e2e_greedy (16.8 on 2 of 3; first run noise),
  /teacher/dashboard (16.8, 73px short page, content verified by probe),
  /admin/students (16.7).
- /app: p95 33.3 CONSISTENT x4+ (gt50 0, longtasks 0, CLS 0, main thread clean:
  Scripting 60-65, Paint 22-29, Composite 11-13 ms/s). Arms: guest-reveal clip-path kill
  FLAT; img fades FLAT; .ula-spine display:none -> 16.8 x2 (and rail-only OR chip-only each
  tip it to 16.8). Attribution: the spine's fixed layers push software-raster composite of
  the frame stack just over one vsync; no per-frame JS write remains (fill quantised P6,
  pips transition only on section crossing). Per the brief's own caveat (software raster is
  pessimistic; judge by main-thread metrics + A/B deltas) this reads as a headless artifact,
  not a user-facing jank source. NO PATCH (hiding contract chrome is forbidden; no writable
  one-cause source isolated). Recorded as the one borderline page.

## /owner/ai residual - attribution + CountIn FAILED
- Attribution (current build, --commits on unminified + loaf): the residual's biggest single
  item is the TanStack Query notify task (442ms incl. 99ms forced layout) when data lands
  DURING the scroll - the charts' first animated mount, a LOAD-TIME overlap, not steady-state.
  Charts do NOT re-render during scroll (memoized props hold; no Bar/Line in --commits).
  In-scroll React commits (15): CountIn x6, ScrollSpine x5 (section chip), Reveal x3 (P8's
  state flips), 1 nav-chrome commit.
- CountIn arm (instant settle): gt50/1000 3.99/4.93/4.44/3.55 -> 1.77/3.55/3.29/2.88, 4/4 down
  (~32%), p95 moved 1/4. PARTIAL.
- CountIn DOM-direct rewrite (textContent ticks, no React commits - the useRailFill contract):
  A/B 3 clean pairs: 0.89->3.11, 4.44->3.29, 2.05->2.22 (sum 7.4 -> 8.6). NO EFFECT - FAILED,
  REVERTED. The arm's win was the removed text writes + paint, not the React commits;
  killing the count-up is not shippable (designed motion, no functional replacement).
- Standing: /owner/ai p95 50 @4x / 66.6 @6x residual = load-overlap chart mount + query notify
  + software-raster of the chart cards; no writable one-cause source found after P5/P8.

## V1-L1 landing phone-height (lane V defect) - INTENDED DESIGN, no patch
- Lane V report (static seat captures at 390 light): bands 02-05 each hold a full 844px
  viewport with only a heading + 1-2 lines, then a near-empty gradient band of ~1 viewport.
- First attribution (mine, reported to parent) was WRONG: r369.css:772-774
  (@media max-width:1023 .w369-band min-block-size:min(80svh,40rem)) computes to 397px and
  is inert - band content already exceeds it; removing it changes nothing lane V saw.
- Measured cause (DOM probe at 390x844, dist-i): band heads are 1182px = 140svh, from the
  r377 phone pin (r369.css:3499-3540): each band head is a 140svh runway holding a sticky
  100svh stage (number/kicker/headline/sentence, centred), ~40svh travel, then the subject
  scene. That pin IS the "full viewport with a small heading" + the gradient runway.
- Deliberate + gated: r377 comment records that r374 S2 removed the phone pin and reddened
  tests/r305/band-scroll-stop.e2e.ts at 390px (>=30% vh pinned per band, 8 bands, 390 AND
  1440); the 140svh pin is the restore. r383 adds view-timeline choreography so the pin
  never looks frozen; static seat captures catch it mid-build (seat 9: sentence at
  opacity ~0 in its cover 45-75% range), reading emptier than a live scroll.
- Decision (parent, owner-order applied): KEEP the pin. Natural-height removal would weaken
  the r305 gate (forbidden by the brief); a 140->130svh trim has no measured benefit and
  risks the r383 choreography. Eyes before (390 light, seats 02-11) archived at
  /tmp/eye390-before (seat-06 pinned beat, seat-09 mid-choreography, sheet-02-11 overview).
- Band heights at 390 (probe-bands2): story 2167 (head 1182/body 809), stars 1093,
  progress 2540 (1182/1182), rewards 1823 (1182/465), levels 2473 (1182/1116); doc 24243px.

## iPhone 13 profile spot-check (4x, current build) - budget confirmed on the 2nd phone profile
- /student/dashboard (settle 7000): p95 16.8, gt50/1000 0, longtasks 0, CLS 0. PASS.
- Exam runner (--exam-start --click .oex-begin-actions, 11218px): p95 16.8, gt50/1000 0,
  longtasks 0, CLS 0. PASS (matches/exceeds the pixel7 runner numbers).
- /app: p95 16.8, gt50/1000 0, longtasks 0, CLS 0. PASS on iphone13 - the /app borderline
  (p95 33.3) is specific to the pixel7 profile run, same software-raster attribution.
- / (landing): p95 33.4, gt50/1000 1.0 (within the <=2 budget), longtasks 5 (max 126ms,
  no scroll-handler attribution - load-overlap, same pattern as pixel7), CLS 0. Same
  verdict as pixel7: gt50 within budget, p95 one vsync step over, paint-dominated under
  software raster per the brief caveat.

## FINAL budget sweep on main HEAD 8154f08 (batch 18, 4x pixel7 unless noted) - NO REGRESSION
- PASS: /auth 16.7, /help 16.7, /student/dashboard 16.8, /student/courses 16.8,
  course page 16.8, lecture 16.7, exam runner 16.7 (gt50 0), /teacher/dashboard 16.8
  (short page), /admin/students 16.7, /colleges/leaderboard 16.8 (80-row stub),
  /student/messages 16.8 (100-msg stub), More-sheet drawer over /owner/system 16.8.
- /app: p95 16.8 x2 CONSISTENT on final main - the wave-2 borderline (33.3 x4) does not
  reproduce; gt50 0, longtasks 0, CLS 0. Now WITHIN BUDGET on pixel7 too.
- /owner/ai: p95 33.4, gt50/1000 0.41-1.23 - interleaved A/B x2 vs the pre-batch-18
  build is FLAT (33.4 x4 both sides); the recorded residual p95 50 does not reproduce
  on either build in the current box state. Within gt50 budget; p95 one vsync step
  over 24, same class as the landing verdict.
- / (landing): p95 33.4, gt50/1000 0.25, longtasks 0, CLS 0 - unchanged verdict.

## axe sweep (axe-core 4.14.1, all route families x 390/1440 x light/dark, mock transport)
- Harness: axe-sweep.mjs (untracked; same context/theme seeding as capture.ts + PAGE_EMPTY
  guard after the dead-server false-positive: identical document-title/html-has-lang/
  landmark-one-main/page-has-heading-one on every page = axe ran on an empty document).
- CLEAN x4 each: / /about /help /app /auth /colleges/leaderboard /student/dashboard
  /student/courses /student/messages /student/online-exams (runner open, 30-MCQ stub)
  /owner/ai /owner/system /owner/dashboard /admin/students.
- 4 real violations found and FIXED (verified CLEAN x4 after each fix; tsc + parity
  201/201 + colors + raw-css + motion-tokens PASS):
  1. Course page landmark-unique: Sheet region "محاضرات المقرر" duplicated the section's
     landmark -> caption "قائمة محاضرات المقرر" (matches the assignments convention);
     r319 e2e selector updated.
  2. Video rate button label-content-name-mismatch (serious): aria-label "سرعة التشغيل"
     vs visible "1×" -> name now includes the visible rate.
  3. KPI band aria-allowed-role: <Link role="listitem"> dropped link semantics -> band is
     role="group", cells keep native roles (Sheet.tsx, shared).
  4. /institution/quality: two unlabeled role="search" landmarks (landmark-unique) ->
     InstFilters gains ariaLabel; catalog group title h4 -> h3 (heading-order under h2
     section titles).

## Firefox sweep (gecko instrument: rAF sampler + wheel, NO CDP throttle, no touch) on final main
- scroll-perf-gecko.mjs gained --role/--settle/--stub/--click/--exam-start (mock transport).
- Relative scroll check (wheel, no throttle - absolute numbers are NOT comparable to the
  chromium 4x runs; the ordering is the signal): /help 17.4, /auth 17.4, /app 33.5 (gt50 0),
  /student/dashboard 17.5, /student/courses 17.3, course page 17.6, lecture 17.5,
  /student/messages 17.5 (100-msg stub), exam runner 17.3 (stubbed, runner open),
  /teacher/dashboard 17.4, /admin/students 17.5, /colleges/leaderboard 17.6 (80-row stub),
  /owner/ai 17.4 - gt50/1000 <= 0.25 everywhere except the landing.
- /owner/ai shows NO residual in Firefox (p95 17.4 vs chromium 33.4-50) - consistent with
  the chromium attribution (software-raster composite of the chart-card stack, headless-only).
- Landing: p95 83.1, gt50/1000 9.6 - matches the pre-existing headless-Firefox landing
  record (83-99, r387 early runs); unchanged, wheel-driven, no throttle.
- Clipping eyes (fx-shot.mjs, viewport shots top+mid): / /app /student/dashboard
  /student/courses/offr_e2e_algorithms x 390/1440 x light - no clipping, seam, overflow or
  missing-section defect (sheets /tmp/fx-shots/sheet-390.png, sheet-1440.png).
- Honest not-run in Firefox: dark theme and 768/2560 eyes; touch emulation and CPU
  throttle (no CDP); More-sheet drawer; clip-audit.mts is chromium-bound (custom
  executablePath) so the Firefox clip pass is eyes-only. WebKit: still blocked
  (missing system libs, recorded).

## Firefox landing p95 83 attribution - headless software raster, NO PATCH
- Interleaved A/B on final main (gecko, wheel, px 4000, arms x2 each):
  choreography kill (.w369-band-stage > * animation:none) FLAT (p50 49.8/50.2 vs
  50.1/50.2; gt50 7.75-9.5 both sides); unpin (band-head min-block-size 0 + stage
  static) FLAT (83.5/83.2 vs 83.8/67.3); ALL animations/transitions paused FLAT.
  Band-background kill (r369 gradient grounds -> plain --bg): p50 50->33.4 x2,
  gt50 8.75->3.75/4.0 x2.
- Attribution: per-frame re-rasterization of the layered r369 gradient grounds under
  headless software raster. NOT scroll JS (all-JS-motion arms flat), NOT the pin,
  NOT the view-timeline choreography (Firefox 159 supports view()/scroll() - probed).
  Matches the brief's software-raster caveat and the /owner/ai cross-browser check
  (gecko p95 17.4 there). A real fix would mean deleting the designed gradient
  grounds - not a one-cause scroll defect. Recorded, no patch.
## Firefox eyes round 2 - dark + 768 + 2560 (fx-shot.mjs, now committed)
- 4 routes x (390 dark, 1440 dark, 768 light+dark, 2560 light+dark) top+mid:
  no clipping, seams, overflow, or composition break at any combo (sheets
  /tmp/fx-shots/sheet-390-dark.png, sheet-1440-dark.png, sheet-768.png, sheet-2560.png).

## Cross-check lane (batch H86-H97, head c306017) - 1 pre-existing violation fixed
- axe on changed families 390/1440 x light/dark: /student/messages /student/profile
  /student/community /student/colleges /colleges/leaderboard /teacher/profile
  /owner/ai - CLEAN x4 EXCEPT /teacher/profile aria-allowed-role (minor) x1:
  CourseRow is a <Link role="listitem"> inside .tq-rows role="list" - link semantics
  dropped (same class as the KPI band fix). Pre-existing since cb9363f (r383); H88
  touched icon sizes only (verified: zero role changes in f03e8b6). Page was outside
  the original 17-family sweep.
- FIX (KpiBand pattern): .tq-rows role="list" -> role="group"; Link keeps its native
  role (role="listitem" removed). Verified CLEAN x4 after fix. Gates: tsc, parity
  201/201, colors, raw-css, motion-tokens PASS.
- Budget sweep on c306017 (4x pixel7): every family within reference except box-state
  noise on short pages this window: /app 33.2-33.3 x3, /student/courses 33.3,
  lecture 33.3, leaderboard 33.3 - each FLAT in interleaved A/B vs a52e7ec
  (/app 33.3 x2 both; courses 16.8 x2 both; lecture 16.8/33.3 vs 33.3/16.8;
  leaderboard 33.3 vs 33.2). gt50 <= 0.33 everywhere; budgets hold. NO REGRESSION.

## Cross-check lane (batch H98/H99, head 44f528c) - 1 more pre-existing violation fixed
- axe on changed families 390/1440 x light/dark: /student/research /student/courses/
  offr_e2e_algorithms /owner/dashboard CLEAN x4; /teacher/research
  label-content-name-mismatch (serious) x1: the research-queue row button's aria-label
  ("title - status") was narrower than its visible content (title + student + course
  code + status chip). Pre-existing (last touches: 7c05c3c icons, cb9363f); H98 changed
  ScanResults/StatusPipeline icon sizes only. Page entered the sweep via the H98 paper
  components.
- FIX: drop the redundant aria-label - the StatusChip already renders the status
  visibly inside the button, so the content-derived name is complete and now matches.
  Verified CLEAN x4 after fix. Gates: tsc, parity 201/201, colors, raw-css,
  motion-tokens PASS. Only visual-capture e2e references the route (no label
  selectors).

## Cross-check lane (batch V3-E1, head 77f3a2a) - 1 pre-existing violation fixed
- axe on changed family /teacher/intelligence 390/1440 x light/dark: aria-allowed-role
  (minor) x2 - OfferingRow is a <Link role="listitem"> inside .tq-rows role="list",
  the same class as the /teacher/profile fix (055062b). Pre-existing: FLAT vs a52e7ec
  (same violation x2). The 77f3a2a change itself (risk-row chip through EmojiIcon)
  introduces no violation.
- FIX (same pattern as 055062b): .tq-rows role="list" -> role="group"; Link keeps its
  native role (role="listitem" removed). Verified CLEAN x4 after fix. Gates: tsc,
  parity 201/201, colors, raw-css, motion-tokens PASS.
- Budget sweep on 77f3a2a (4x pixel7): / 33.4 (gt50 0.17), /auth /help /app 16.8,
  /student/dashboard 16.8, /student/courses 16.8, course detail 16.8, lecture 16.7,
  exam runner 16.7, messages (100-stub) 16.8, leaderboard (80-stub) 16.8,
  /teacher/dashboard 16.8, /teacher/intelligence 16.8, /admin/students 16.7,
  /owner/ai 33.4 (gt50 0.82), /owner/system More-sheet 16.8 - all within reference.
  NO REGRESSION.
