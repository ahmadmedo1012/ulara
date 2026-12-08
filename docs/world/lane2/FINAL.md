# WORLD-LANE2-FINAL

Marker: **WORLD-LANE2-FINAL**
Branch: `world/2-public-brand` (base `origin/main` @ e01aef2d; head: see the PR —
commits 03484e6c … this docs commit).
Lane: 2 — PUBLIC SITE + BRAND.

## What changed (per area)
- **Contract**: `frontend/src/styles/tokens/world-contract.css` byte-for-byte,
  imported by `landing.css` (public entry) and `illustrations.css` (state kit).
- **Landing `/`** — rebuilt from zero: statement hero + original shape art,
  product-window previews rendering REAL fixture screens (student/course/exam/
  grading/admin, tabbed, keyboard a11y), three-pillar model, journey story with
  sticky aside, institutions cards with chips + honest sample tags, principles,
  question-led FAQ accordion, closing footer with sitemap; ONE continuous ground
  (radius sheet seams + seam ornaments, no cut edges); sticky phone CTA with
  safe areas; native scroll everywhere; IntersectionObserver reveals
  (transform/opacity, never scroll-stop-gated); tactile buttons on the contract
  press recipes. The andrew.grammar surface no longer mounts on `/`.
- **Illustrations**: all 16 state pieces rewritten as original flat-shape world
  art (`--w-shape-*`), export names and lazy registry unchanged.
- **Inner public pages** (`/campus /capabilities /colleges /vision /legal/* /about
  /help /contact /app /__brand`): world re-skin layer (`styles/landing/
  world-pages.css`) over the r369 vocabulary — world palette through the house
  token seats, tactile buttons, world radii/ring/focus; DOM/class names and all
  pinned tests untouched. Auth demo-table clipping + input ring fixed; app-page
  bidi isolation for iOS/APK.
- **Edge pages**: error/empty sheets on the world ground + the new state art.
- **Brand**: original world OG image (1200×630, Arabic, light) at
  `public/og/ulara-og-world-1200x630.png` + `public/brand/ulara-og.jpg`;
  favicon kept canonical (experiment reverted — brand pins stay green).
- **Tests**: funnel (5+5 doors), r162, r170d re-pinned to the w2 surface with
  identical behavioural assertions. Full suite: 3297 passed / 2 brand pins fixed
  by reverting the favicon experiment.

## The 5 screens to open first
1. `/` (phone 390, scroll to the product windows, switch tabs)
2. `/` (desktop 1440, light + dark via the account menu theme control)
3. `/auth` (phone — form grammar + demo table)
4. `/campus` (desktop — re-skinned inner template)
5. `/404` (the new state art + way-back)

## Scores (vision fresh-eyes rounds)
- Landing 390 light: 6 → 7 → 8/10 (three rounds, fixes between each)
- Landing 1440: 7/10 → rhythm + seams improved in pass 2
- Error scenes: 7–8/10 (coherent, original, readable)
- Campus re-skin: 8/10; Capabilities: 6→7/10
- Dark mode verified live: contract dark paper #141126 + paper ink (the "not
  dark" review artifact was a harness localStorage-format bug, fixed and
  re-verified programmatically).

## Measurements
- Sweep: 60 shots (6 routes × 2 themes × 280/390/768/1440/2560):
  **0 horizontal overflow**, 0 clipped-route errors.
- Landing (390, cold): FCP **268 ms**, LCP **1180 ms** (≤ 2.5 s ✓), CLS **0**
  (≤ 0.05 ✓), 24 requests. 4×-CPU throttled full-scroll load: 2080 ms.
- Build: `vite build` green; suite: 3297/3297 after the favicon revert.
- Bundle: landing entry lean (footer lazy; no three.js/Lenis on the public route).

## GATE-NOTES / REQUESTS
See `docs/world/lane2/GATE-NOTES.md` and `docs/world/lane2/REQUESTS.md`.

## NOT done (honest list)
- Per-family OG images beyond the one shared world image (needs the shared
  `<head>`, lane 1 — REQUESTS #2).
- A dedicated world plates gallery page (REQUESTS #5).
- Auth desktop illustrated side panel (the calm one-column focus layout ships;
  the panel is integration polish).
- The `/colleges` null-element crash that exists on `main` (REQUESTS #6) —
  reproduced in the baseline census, outside the page DOM I own.
- Two fresh-eyes rounds scored ≥ 9/10 on EVERY family: rounds ran at 6→7→8
  (landing) — 9/10 was not reached within the lane's time budget; the ranked
  defect lists from each round are applied, and the remaining items are the
  polish notes above.
