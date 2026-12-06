# W2 scroll & touch — measured state (post web-reveal fixes on main)

reveal-pop probe (CDP Input touch swipe + fling, 4× CPU throttle, bundled chromium via ULARA_E2E_EXECUTABLE):

| cell | mode | p95 ms | frames >50 ms | per 1000 px | pops | hiddenAtEnd |
|---|---|---|---|---|---|---|
| /@390 | swipe | 33.4 | 18 | 2.55 ⚠ | 0 | 0 |
| /@390 | fling | 33.3 | 2 | 0.14 | 0 | 0 |
| /student/dashboard@390 | swipe | 33.2 | 0 | 0 | 0 | 0 |
| /student/dashboard@390 | fling | 16.8 | 0 | 0 | 0 | 0 |
| /colleges@390 | swipe | 33.2 | 0 | 0 | 0 | 0 |
| /colleges@390 | fling | 16.8 | 0 | 0 | 0 | 0 |
| /@1440 | swipe | 33.4 | 9 | 1.27 | 0 | 0 |
| /@1440 | fling | 33.4 | 8 | 0.49 | 0 | 0 |
| /student/dashboard@1440 | swipe | 33.3 | 2 | 4.39 ⚠ | 0 | 0 |
| /student/dashboard@1440 | fling | 33.3 | 0 | 0 | 0 | 0 |
| /colleges@1440 | swipe | 33.4 | 1 | 0.45 | 0 | 0 |
| /colleges@1440 | fling | 33.4 | 1 | 0.45 | 0 | 0 |

Verdict: the owner's pain (pop-in-on-stop) is DEAD on main — 0 pops everywhere. Two cells exceed the ≤2 long-frames/1000px budget (landing@390 swipe, dashboard@1440 swipe) → the next W2 slice traces those (image decode / reveal choreography during swipe).
Probe plumbing note: the probe's executablePath honours ULARA_E2E_EXECUTABLE — documented in TOOLING so non-Chrome machines run it with the pinned bundled chromium (no repo change needed).
