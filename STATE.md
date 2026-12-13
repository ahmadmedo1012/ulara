# ULARA r420 — live state (≤30 lines, rewritten per phase)

Head: `221bd03e` on `main`. Worktrees: lead `ulara/`, A `ulara-a` (`r420/sub-a`), B `ulara-b` (`r420/sub-b`).

## Shipped (all on main, Vercel READY per push)
- LEAD P1–P3b: GSAP stage, poster hero, pinned chapters, StageProgress/Cursor.
- LEAD live-audit loop: hero leading, whispers, topbar burger, document-head air, pin-fit (44svh), principles poster, footer feather, institutions card.
- LEAD perf/fixes/gates: landing lazy chunk (`71e4c014`, entry 32.7KB gz); 404 plate; StageCursor deadlock; print→EOF; motion gate + kh DEBT; color/raw-css clean; suite 3440/3440.
- A R6 (7 slices) + R7 complete: lazy-CSS audit #2/#3 (`a92ec449`, :root --w2 rung), plates index (`c1567f33`), register dark whisper (`221bd03e`); chapters-dark/error-dark/public-full-page measured CLEAN (dark contrast eyebrow 8.28); Kufi crowding = non-overlap 0.12em, no churn (lead call).
- B: SDK58, glass tab bar, arc, hero-wash (`40eddaff`); capture rig f2.0 scroll fix (`62dce249`, tablet leg green, pixel_5 f2.0 asserts were visibility-bound); B3 welcome wireframe retired (`b67d370a`) — Mobile smoke journey FAILED @b67d370a, B forensics in flight.

## In flight
- A8 (dispatched): authed shell sweep, tablet widths, RM final states, print visual, keyboard/focus.
- B3: smoke-failure forensics → login void + blue links slice (emulator-measured); then capture re-dispatch + soak (sequenced, once each).

## Verified this round
Emulator APKs 40eddaff screenshotted (welcome wireframe + login void/blue measured); B3 welcome awaiting fresh APK (lane in_progress @b67d370a). FSM coarse clean; /app card seated; register dark whisper live; production 200 no console errors; six gates green.

## Red / known
- Pixel baselines stale by design (integrator regen later).
- Reem Kufi counters interlock at display sizes (font-geometric; measured non-overlapping).
- Logo mark carries a star — brand asset, owner call.

## Next (P8 loop)
Lead: verify A8 slices + B3 welcome on emulator; delegate B4 soak/capture when B3 lands. Owner-only: real-phone feel test, Apple/Google accounts, FCM/APNs.
