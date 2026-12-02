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
