# r375 real-device plan (mobile)

Why: every performance number so far comes from a software-rendered emulator
(r372: dashboard scroll 178 frames, 11.24% janky, p50 16ms, p95 42ms). That
is a ceiling, not a device number, and the cause of the tail was never
isolated. No code is changed on a guess: the CountUp mirror (one state update
per shaped-string change) is the suspect, the entering stagger animations are
the other. This plan measures first.

## Devices
- One low-end Android (2-3 GB RAM, 60 Hz) and one mid-range (90/120 Hz).
- One iPhone with the unsigned IPA sideloaded (SideStore), only for the visual pass.
- Release APK from main (signed, fingerprint in docs/redesign/r375/RELEASES.md), never the dev client.

## Jank protocol (Android, per device, per screen)
1. `adb shell am force-stop ly.ulara.app`, sign in as the student test account, open the screen.
2. `adb shell dumpsys gfxinfo ly.ulara.app reset`
3. Scripted swipes (same as r372): 5 down, 3 up, 250-300 ms each, `adb shell input swipe`.
4. `adb shell dumpsys gfxinfo ly.ulara.app` and keep: total frames, janky %, p50/p90/p95/p99.
5. Screens: student dashboard, student courses, owner dashboard (four CountUp tiles), gamification (20 stations).
6. Repeat 3 runs, report the median run. Save raw output next to the report.

## Before / after rule
- Baseline = main at the commit under test. Change = one isolated commit (candidate: render CountUp's number from the shared value without the JS mirror when reduced motion is off, or cap the mirror at 15 updates/s).
- Keep the change only if the median janky % drops by at least 2 points on the low-end device and p95 does not rise. Otherwise revert and record the result.

## Visual pass (same devices)
- Small phone (320 dp wide), 200% font scale, landscape, dark and light, RTL.
- Check: no clipped Arabic text, tab bar not covered by the dev toast (release build has none), mastery-path station grid (5 per row) at 200% font, KPI cards, bottom sheets.
- Screens: dashboard per role, gamification, achievements, profile, settings, auth.

## Behaviour that must not change
- Sign-in, token refresh, offline queue and the offline banner (check-offline.yaml), push registration.
- Haptics and sound stay off by default.

## Open owner items (not blocking)
- Apple Developer account for a signed IPA and TestFlight.
- Expo push projectId.
- Play Console / store accounts.
