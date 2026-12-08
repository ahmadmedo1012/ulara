# Plan — 011-public-living (lane 2, LIFE round)

Architecture: consume the LIFE CONTRACT (tokens + `lib/life` engine) landed in
commit 1; express life through three layers, all inside lane-2 files:

1. **CSS-first** — `styles/landing/life.css` (new, imported by `landing.css`)
   holds choreography for the landing; `styles/illustrations.css` (existing,
   lane-2) gains `data-life` animation blocks for the stable mk-ill registry;
   `styles/plates.css` gains the living-pattern catalogue samples;
   `styles/auth/*` gains form micro-interactions. All curves are the contract
   springs; all ambient/pointer motion is gated by observers + media queries.
2. **Page-local TSX** — `components/landing/world/life/` (new): tiny hooks
   (`useAmbientVisible` IO gate toggling `data-life-on`, `useWordKinetic`
   Intl.Segmenter word splitting, `useHeroParallax` pointer parallax, count-up
   via `useCountUp`) consumed ONLY by lane-2 components; no shared primitive
   signatures change.
3. **Existing engines stay** — `initWorldReveal` grammar unchanged (tests
   pin it); `worldTransitions` (lane 1) unchanged; BrandLoader unchanged.

Risk map → mitigations:
- Pinned tests (`landing-funnel`, `MK-illustration`, `r170d`, `r162`, `r363`,
  `truthfulness`, `assets`) → class names and DOM contracts frozen; motion
  added via attributes/classes on existing nodes or additive wrappers marked
  `aria-hidden`.
- CLS → ambient/parallax layers are absolutely-positioned decorative SVG
  already in flow; entrances animate transform/opacity only.
- JS budget → engine files are contract-owned (shared); lane additions are
  <8 KB gz on the landing chunk; hooks ride the lazy landing chunk.
- Reduced motion → every keyframe block has a `@media (prefers-reduced-motion:
  reduce)` static twin; JS gates via `reducedMotion()` from `lib/life`.

Verification: `npx vitest run` (full), `npm run build`, Lighthouse on the
preview deploy, Playwright filmstrips (scratch, outside repo), CSS gates
(`check-colors`, `check-raw-css`, `check-motion-tokens`, css-coverage).
