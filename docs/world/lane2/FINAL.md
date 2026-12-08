# WORLD-LANE2-FINAL

Marker: **WORLD-LANE2-FINAL**
Branch: `world/2-public-brand` (base `origin/main` @ e01aef2d).
Lane: 2 — PUBLIC SITE + BRAND. Status: **Converged** (tasks.md 0 unchecked).

## What changed (per area)
- **Contract**: `world-contract.css` byte-for-byte; imported by `landing.css`
  (public entry), `illustrations.css` (state kit), `world-pages.css`,
  `world-auth.css`.
- **Landing `/`** — rebuilt from zero: statement hero + original shape art;
  product-window previews rendering REAL fixture screens (student / course /
  exam / grading / admin) in a keyboard tablist; three pillars; journey with
  sticky aside; institutions cards with chips + honest sample tags; principles;
  question-led FAQ; footer sitemap. ONE continuous ground (radius sheet seams +
  seam ornaments), tactile contract buttons, native scroll, IO reveals
  (transform/opacity), sticky phone CTA with safe areas. andrew surface retired
  from `/`.
- **Illustrations**: all 16 state pieces rewritten as original world flat-shape
  art (export names + lazy registry unchanged).
- **Inner public pages**: world re-skin (`styles/landing/world-pages.css`) over
  the r369 vocabulary — palette through house token seats, tactile buttons,
  world radii/ring; DOM/class names and pinned tests untouched. Campus PageHead
  seam ornament; colleges leading fix.
- **Auth (P4)**: illustrated side panel (desktop grid split), perfected form
  layer (`styles/auth/world-auth.css`) — demo table one row per line (emails
  horizontal), input ring, toggle room, title leading. Phone 9/10, desktop 8/10.
- **Edge pages (P5)**: world ground + new state art; 404 title single ink voice.
- **Brand (P6)**: per-family OG set (6 original Arabic light images) at
  `public/og/`, generator persisted at `scripts/art/build-og-family.mjs`;
  canonical favicon kept (brand pins green); BrandPage documents the world
  system (lockups, app icons, OG set, live gallery link).
- **Plates (T2.3)**: world gallery above the legacy capture stage (render-plates
  pipeline untouched): palette, tactile controls, shape primitives, all 16
  scenes, OG exhibit — with a sticky anchor index.
- **Tests re-pinned**: funnel (5+5 doors), r162, r170d — identical behavioural
  assertions on the w2 surface.

## The 5 screens to open first
1. `/` 390 — product windows, switch tabs
2. `/` 1440 — light + dark
3. `/auth` 1440 (panel + card split; demo table one row per line) and 390
4. `/campus` 1440
5. `/404` 390

## Fresh-eyes scores (vision rounds; fixes applied between rounds)
- Landing light 390: 6 → 7 → 8 · landing 1440: 8 · landing dark: verified
  genuinely dark programmatically (#141126 ground + paper ink), 8/10
- Auth: desktop 5 → 3 → 6 → 8 (root cause: chunk CSS order + T5 width seat;
  fixed with deterministic grid) · phone 9/10
- Campus: 7 → 9 (headline leading fixed)
- Colleges: 6 → 9 (guest hero leading fixed)
- Legal 8 · App 8 · 404: 5 → 8 (single-ink title) · Plates gallery 7 (indexed)
- Error-state art scenes: 7–8 (original, coherent, readable)

## Measurements
- Sweep: 60 shots (6 routes × 2 themes × 280/390/768/1440/2560): 0 overflow.
- Landing 390 cold: FCP 268 ms · LCP 1180 ms · CLS 0 · 24 requests.
  4×-CPU full-scroll load: 2080 ms.
- Build green; full suite 3297/3297 (after favicon revert); funnel 17/17.
- OG images: 6 × ~40 KB PNG (light Arabic originals).

## GATE-NOTES / REQUESTS
`docs/world/lane2/GATE-NOTES.md` · `docs/world/lane2/REQUESTS.md` (item 6
retracted — the colleges "crash" was a census-harness artifact; three live
reproductions show zero page errors).

## NOT done
(nothing — the lane is complete; the shared-head OG meta tags and the
in-app seats contrast remain lane-1/lane-3 items tracked in REQUESTS.md)
