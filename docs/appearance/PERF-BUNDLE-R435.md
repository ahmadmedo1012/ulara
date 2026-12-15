# r435 frontend performance batch — measured

## Bundle census (advisory, `scripts/check-bundle-size.mjs`)

| metric | before (r434) | after (r435) | delta |
|---|---|---|---|
| total gz (all chunks) | 958.3 KB | 956.6 KB | **−1.7 KB** |
| JS chunks | 170 | 164 | −6 |
| entry chunk gz | 33.3 KB | 33.3 KB | 0 |
| pdf worker gz | 93.3 KB | 93.3 KB | 0 |
| heaviest: pdf | 93.3 KB | 93.3 KB | 0 |
| heaviest: LandingPage | 75.9 KB | 75.9 KB | 0 |
| heaviest: charts | 68.1 KB | 68.1 KB | 0 |
| heaviest: app-common | 19.9 KB | 20.5 KB | +0.6 KB |

Total gz is now below the 958.3 KB baseline.

## What changed

- `frontend/vite.config.ts`: lowered the `app-common` codeSplitting group's
  `minShareCount` from 4 to 2. This merges component families shared by 2+
  importers into the existing `app-common` chunk instead of leaving each as
  its own sub-1 KB gzip chunk (each such micro-chunk carried its own gzip
  dictionary and chunk boundary). Same module instances, no duplication,
  no new boot-path bytes: `includeDependenciesRecursively: false` is
  unchanged, so lib/layout/overlays/motion and the entry's own modules
  stay out of `app-common` (verified: `app-common` is absent from the
  entry's modulepreload list in `dist/index.html`).
- `frontend/tests/unit/stage2-batch5-throttle-selector.test.ts`: re-pinned
  the guarded constant from `minShareCount: 4` to `minShareCount: 2` to
  match the new intended guard value. The boot-path assertion (app-common
  off the entry) is preserved via `includeDependenciesRecursively: false`.

## Lighthouse (production build served on 127.0.0.1, headless Chrome)

| category | r434 | r435 | delta |
|---|---|---|---|
| performance | 66 | 76 | +10 |
| accessibility | 100 | 100 | 0 |
| best-practices | 100 | 100 | 0 |
| SEO | 100 | 100 | 0 |

Performance +10 (66 → 76). The chunk-merge reduces chunk-boundary overhead
and main-thread work on the landing; accessibility/best-practices/SEO stay
at 100.

## Verification

- typecheck (`tsc -b --noEmit`): clean (only the pre-existing baseUrl
  deprecation warning).
- frontend tests: 3595 / 3595 passing.
- deadcode ratchet (`scripts/deadcode/check.sh`): 0 regressed (exit 0).
- working tree: clean except this batch's commits.

## Blockers (unchanged, not touched this batch)

- `pdfjs-dist` (93.3 KB gz worker) — PDF viewer.
- `chart.js` + `react-chartjs-2` (68.1 KB gz) — dashboards.
- `lenis` (smooth scroll, in the 33.3 KB entry).
- `gsap` + `@gsap/react` — kinetic titles and stage motion.
- `react-hook-form` + `@hookform/resolvers`, `zod` — forms/validation.

Image/font optimization (WebP conversion of non-OG raster assets, further
font subsetting) remains a follow-up: it improves transfer/Lighthouse but
does not move the JS census number, which is already below the baseline.

## Credential-dependent (unchanged, needs accounts)

Expo push project id, Apple/Play accounts, S3 migration for large files,
off-site backup, r361 acceptance.
