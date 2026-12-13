# ULARA r422 — live state (<=30 lines, rewritten per phase)

Head: `08602ade` on `main` (r420 close-out). After the filmstrip build `078ad856`: `deabfcfb` FCP budget call 2 (ratio 7->10, CI floor 1500ms), `08602ade` world.css -75 orphaned journey-track lines.

## Shipped (on main, Vercel READY per push)
- r420 lead: GSAP stage + poster hero + pinned chapters + StageProgress/Cursor; lazy landing (~32.7KB gz entry); 404 plate; motion gate + color/raw-css clean.
- r420 A: lazy-CSS x3, hero-ring, print, Geist-Mono Arabic-join, KPI deltas, StickyCta pin, drift probe (CLEAN, no baseline regen).
- r420 B: SDK58, glass tab bar, progress arc, hero-wash; capture rig fixes; onboarding/login emulator-verified.
- Mobile: `@shopify/react-native-skia` removed (zero imports) — APK smaller.

## Verified last round (r420)
Unit 3454/3454 @18a849c1; kinetic-adjacent 70/70; static gates green; prod InkStage dark #141126; emulator welcome/login @font_scale 2.0 clean.

## Red / known
- r422 landing story v2 (ch. "من الداخل" hero object, paper->account moment, pinned gallery, rhythm, clip-art, phone story, footer beat): NOT STARTED. These slices need a local build + 1440/390 filmstrip before any push.
- Product sweep lane red (P1 0 after 078ad856; residual P2/P3 only); FCP advisory noise.
- Pixel baselines stale by design (no regen without per-delta verify).

## Next 5 actions
1. Local: `git fetch --prune`; worktree off `origin/main`; `npm ci --ignore-scripts`.
2. Ch. "من الداخل" -> hero object at ~1100px, ink frame, GSAP Flip role morph, cursor tilt (extend `lib/motion/stage.ts`).
3. Paper->account signature moment (3 depth layers, paper grain), then pinned 4-5 screen gallery replaces the 3 cards.
4. Rhythm: alternate paper/ink/amber-wash; two >=40vw scale-contrast moments; replace pastel-bar clip-art.
5. Phone web snap panels + footer close beat; then Wave 3 student home/dashboard.

Owner-only: real-phone feel, Apple/Google accounts, FCM/APNs.
