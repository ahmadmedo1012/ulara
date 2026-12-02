# r387 lane P ledger

- P1 landing nav: backdrop blur removed on coarse pointers (frames>20ms/1000px 6.2-8.3 -> 2.8-4.2). Merged ad46461-era.
- P2 landing: auth/register chunk warm-up only in idle tasks and never mid-scroll (longtask 96-116ms -> 0). Merged.
- P3 shell: Topbar `.scrolled` toggled by DOM class, not AppShell state (/student/dashboard 4x CPU, longtasks per run 2 (80ms) -> 0, one run 50ms).
- Measured fine (4x, Pixel 7, short pages): /about /help /colleges /auth p95 16.8ms, 0 longtasks; /admin/users p95 16.7ms.
- Instrument note: CDP synthesizeScrollGesture(touch) is a no-op in headless chromium; scroll-perf drives dispatchTouchEvent.
NEXT: remaining student routes (frames>20ms still ~35/1000px after P3, cause unattributed), 6x run, WebKit/Firefox, intermittent landing onscroll forced layout (~15ms).
