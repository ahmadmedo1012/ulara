# W7 — imagery & art: inventory verdicts

## OG / favicons / manifest
- `og:image` 1200×630 present in both formats (public/og PNG+WebP; the canonical public/brand/ulara-og.jpg referenced by index.html) ✓; favicon.svg + icon-180/192/512 + manifest.webmanifest ✓.
- Per-page-family OG: an SPA's crawlers read index.html only (no SSR/prerender in this lane — backend/api untouched by constitution). ONE canonical platform OG is the SPA-correct choice; per-family OG images would need prerender/middleware — recorded in OWNER-ONLY.md as an owner-level infra decision.

## Image inventory (instrument: alt + intrinsic dims + lazy policy walk, 5 routes)
- All `<img>` carry alt + lazy/decoding policy. ONE fix: the plan-plate art (760×740 viewBox SVG) gained width/height attributes (no pre-CSS layout shift). Inline-SVG illustration components (Illustration/mk-ill) are aria-hidden decorative by contract — not in this census.
- Empty/error art: the States house compositions (art-empty | art-error | art-offline) + the mascot — used ONLY in empty/error/chart-state contexts (States.tsx, ChartState.tsx, EmptyStateArt.tsx); zero mascot on public marketing surfaces (identity law holds).
