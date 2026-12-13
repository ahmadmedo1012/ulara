# ULARA r422 — live state (<=30 lines, rewritten per phase)

Head: Wave 1 pushed from `wip/r422-wave1` (landing story v2). Base was `b2a9ea2f`.

## Shipped (on main, this round)
- Ch. «أُلارا من الداخل» = hero object: ~1160px ink frame + deep shadow, tone-dot role chips, live 01–05 counter, pointer tilt, staggered morph (landing-hero-object.css).
- Story band = «الورق والحبر»: ruled paper sheets w/ doc-type tags, 3 depth layers, amber light + grain; arrive→align→assemble into the account window.
- Pillars = FIVE windowed screens (docs viewer + exam shell added) under a scroll-linked rail; FIXED the r420 cascade bug (bento grid rule beat the gallery flex — gallery was a static grid on main).
- Rhythm: giant amber InkStage numerals + poster «أُلارا.» strip; poster SeamArt/PostArt replace clip-art; footer closing beat (window folds into amber key).
- Phones: window body = snap panel track (one idea/screen), rail = one scroll row; overflow 0 at 390.
- Engine: Flip registered in stage.ts. 4 stylelint errors fixed; ratchet re-pinned 115→121 / 63→68 (measured drift on pristine HEAD, reason in commit).

## Verified this wave
tsc, vite build, vitest 3454/3454, funnel+truthfulness+icons pins, check-raw-css/colors/motion-tokens/life gates green, stylelint ratchet green, filmstrips 1440+390 reviewed per slice, overflow 0 both.

## Red / known
- FCP advisory noise; pixel baselines stale by design (no regen).
- Product sweep lane P2/P3 residual only.

## Next 5 actions
1. Wave 2: phone chrome — overlay menu stagger, route View Transitions, LCP check on mid phone.
2. Wave 3: student home/dashboard flagship (living greeting header, timetable scrub, DrawSVG progress, exam plates, KPI count-ups, Chart.js crosshair).
3. Auth + app-download + 404/403/500 in the kinetic language.
4. F2/F3: teacher gradebook + admin command palette (Linear-grade, Arabic).
5. Mobile: Reanimated 4 polish (splash hand-off, shared-element list→detail, haptic grammar).

Owner-only: real-phone feel, Apple/Google accounts, FCM/APNs.
