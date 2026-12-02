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
