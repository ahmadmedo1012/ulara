# r395 «أسطح المنتج» — product surfaces (web families, data-viz, paper kit)

> **Do not merge until the owner approves — merge order is the owner's.**

## Summary per workstream

### Web product families (sub-agent A, producer lane)
- **student** — north-star (`docs/redesign/r390/NORTH-STAR/student.md`), 14-route hermetic
  BEFORE evidence desk+phone (`REPORTS/student-before.md`), sweep P0 fixes (matrix badge
  contrast re-key, social like-pair restructure), recompose slices (summary-band ink+one-amber
  register, alerts sweep demoted to quiet ghost, composer counter LTR, week-strip hatch register),
  the paper kit wired (transcript→results, weekly sheet→schedule, certificate→achievements,
  completed+issued records only).
- **Independent round-0 verdict: 6.5/10** (`docs/redesign/r395/REVIEWS/ROUND0-student-baseline.md`,
  27 routes × 2 themes × 2 viewports) with a ranked fix-top-down list; the systemic
  honest-data cluster (progress-fill stubs), voice/copy cluster, and bidi/LTR-run class are
  being closed and re-reviewed (round 1 dispatched per family close).
- teacher remainder / admin / quality / owner / institution — same full workflow in flight.

### Data-viz as a showpiece (lead)
- `ULLineChart` (one series over time: indigo thread, amber peak, direct labels, RTL axis),
  `ULDonut` (part-of-whole with direct labelled rows — the row list IS the legend),
  `ChartState` (loading/empty/error seats holding the card's shape, retry outside role="img"),
  shared `chartGeometry`. House voice documented in `docs/redesign/r395/CHART-LANGUAGE.md`
  (chart-type selection table, palette law, states law). 8 unit tests.

### Paper kit — certificates/print/brand (lead)
- `PrintDocHost` (body-level portal, afterprint unwind, body-tag state seat) +
  `PrintableCertificate` / `PrintableTranscript` / `PrintableSchedule` — A4, RTL, B/W-safe,
  tokens only, honesty contract pinned in tests: no invented QR/URL, «—» for nulls, an
  ungraded course never renders as a zero. Original `AcademicSeal` drawing
  (`lib/illustrations/seals.tsx`). 7 unit tests + `tests/e2e/r395-paper.e2e.ts` 3/3.
- OG/favicon: verified current (one canonical OG image is correct for a SPA; per-family
  og:image needs a server seat — HANDOFF #7).

### Mobile
- Dropped by owner ruling mid-round → `apps/mobile/**` is untouched (0 commits under the
  path); audit findings handed to the r396 mobile agent (HANDOFF #0-a).

## Three screens to look at first
1. `/student/results` — «طباعة» opens the A4 transcript preview (paper kit + ONE formatter).
2. `/student/courses` — the progress-fill honesty fix (was: 62%/100% rows reading near-empty).
3. `/student/gamification` — voice-law pass («نقطة إتقان» everywhere, مسار الإتقان stations,
   node states readable by shape).

## Gates run and their results
- `tsc -b` (frontend) clean on every merged slice; `npm run lint` 0 errors.
- Design gates: `check-colors --strict` / `check-raw-css --strict` / `check-motion-tokens` /
  `check-icons` (allowlist seat widened to `components/charts/` — HANDOFF #4) — all green.
- `scripts/brand/zero-trace.sh` PASS; `docs/redesign/r395/check-ownership.sh` clean on every push.
- Unit: 15/15 (charts + print kit). E2E: `r395-paper.e2e.ts` 3/3 on the merged tree.
- r376 sweep + pixel gates: recorded in `PIXEL-IMPACT.md` (no baseline edited; re-measure list
  for the owner at merge).

## Fold-in lists (owner, at merge time)
- `docs/redesign/r395/HANDOFF.md` (additive tokens under `--r395-`, allowlist seat, OG seat,
  shared-token additive-only rule for the r396 mobile agent).
- `docs/redesign/r395/PIXEL-IMPACT.md` (baselines to re-measure) ·
  `docs/redesign/r395/DESIGN-ADDENDUM.md` (four design laws for DESIGN.md) ·
  `docs/redesign/r395/FINAL.md` (per-family table + honest NOT-done list).

## Ownership statement
Touches nothing in the backend, flow (motion/continuity/shell/landing/public pages),
the app shell, or `apps/mobile/**`; no baseline, ratchet, lockfile, `DESIGN.md`,
`CHANGELOG.md` or `shared/design-tokens.json` edit; `docs/api/openapi.json` untouched.

**Do not merge until the owner approves — merge order is the owner's.**
