# r434 frontend performance batch — measured

## Bundle census (advisory, `scripts/check-bundle-size.mjs`)

| metric | before (r433 HEAD) | after (r434) | delta |
|---|---|---|---|
| total gz (all chunks) | 966.9 KB | 958.3 KB | **−8.6 KB** |
| JS chunks | 171 | 170 | −1 |
| entry chunk gz | 33.3 KB | 33.3 KB | 0 |
| pdf worker gz | 93.3 KB | 93.3 KB | 0 |
| heaviest: pdf | 93.3 KB | 93.3 KB | 0 |
| heaviest: LandingPage | 76.5 KB | 75.9 KB | −0.6 KB |
| heaviest: charts | 68.2 KB | 68.1 KB | −0.1 KB |

Target was ≤ 900 KB. Best-effort result is 958.3 KB; the gap to 900 KB is blocked by heavy dependencies (see blockers below).

## What changed

- Removed `@paper-design/shaders-react` from `frontend/package.json` and rewrote `HeroGround.tsx` to render the static CSS poster only (the animated MeshGradient shipped an extra ~8 KB gz lazy chunk and added Lighthouse TBT on no-GPU runners; the poster was already the fallback for reduced-motion / no-WebGL / pre-chunk frames).
- Deleted `frontend/src/lib/gpu.ts` (`canAnimateShader` is no longer called) to keep the deadcode baseline at 0/0.
- WorldLanding below-the-fold lazy-loading (`React.lazy` + `Suspense`) was attempted and measured: it split the sections into extra chunks but added ~5 KB gz of chunk overhead, so it was reverted. Lazy-loading remains a documented future lever for initial-load (LCP/TTI) work, not for the census number.
- Re-pinned the character-art generator so it no longer references the removed `FaceArt` export (keeps `experience-art-characters.test.ts` green).

## Lighthouse (production build served on 127.0.0.1, headless Chrome)

| category | score |
|---|---|
| performance | 66 |
| accessibility | 100 |
| best-practices | 100 |
| SEO | 100 |

Accessibility / best-practices / SEO all at 100; performance 66 is dominated by the heavy JS chunks (pdfjs, chart.js) and the long main-thread work on the landing's animated sections.

## Blockers (documented, not touched this batch)

- `pdfjs-dist` (93.3 KB gz worker) — PDF viewer. Replacing needs a lighter viewer or native `<embed>`; risky, touches PDF viewing flows and their tests.
- `chart.js` + `react-chartjs-2` (68.1 KB gz) — dashboards. Replacing needs a lighter chart lib (e.g. uPlot) and a rewrite of every chart site.
- `lenis` (smooth scroll, in the 33.3 KB entry) — used by `GuestLenisMount` and the r313-lenis unit belt.
- `gsap` + `@gsap/react` — kinetic titles and stage motion across 12 files.
- `react-hook-form` + `@hookform/resolvers`, `zod` — forms/validation across many routes.

## Credential-dependent (unchanged, needs accounts)

Expo push project id, Apple/Play accounts, S3 migration for large files, off-site backup, r361 acceptance.
