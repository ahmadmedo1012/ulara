# Plan — Public Site + Brand (Lane 2)

## Architecture

```
frontend/src/
  components/landing/world/          # NEW public-site composition (w2-*)
    WorldLanding.tsx                 # / surface: hero, pillars, windows, journey,
                                     #   programmes, credibility, faq, cta, footer
    sections/*.tsx                   # one file per band (lazy where heavy)
    preview/*.tsx                    # product-window previews (real fixture data)
    WorldPublicHeader.tsx            # shared public header (guest pages)
    WorldPublicFooter.tsx            # shared public footer
    reveal.ts                        # IntersectionObserver reveal engine
  components/illustrations/          # upgraded flat-shape art (same export names)
  styles/landing/world.css           # landing composition (w2-*)
  styles/world.css                   # shared public-page grammar (w2-page-*)
  styles/errors.css                  # edge pages (world rebuild)
  pages/**                           # recomposed page files in-lane
docs/world/lane2/                    # evidence
specs/002-public-brand/              # this spec kit flow
```

Data: import fixture constants directly (type-safe, no network) for preview windows;
runtime public pages keep their existing data hooks (loading/empty/error states).

## Risks
- Funnel test re-pin: keep 5+5 doors exactly (assertions rewritten, counts preserved).
- Bundle: preview windows + landing must stay lazy-friendly; no three.js on `/`.
- RTL: build LTR-first CSS is wrong; use logical properties everywhere.

## Order (biggest visible win first)
P0 evidence → P1 landing → P2 art → P3 pages → P4 auth → P5 edge → P6 brand → P7 sweep.
