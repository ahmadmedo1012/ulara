# R374-FINAL

Branch: `r374/web-learning-polish` (based on `origin/r369/new-identity` — the
remote had no the identity branch, so the new identity was **not** promoted to
`main` when this round started).
Agent: local (web). Remote agent owns mobile / backend / CI / branch ops.

## What landed

- **S1 — academic voice.** The landing's 20-level game ladder became
  **مسار الإتقان** (4 academic phases × 5 stations, one progress ring instead
  of twenty cartoon badges); rewards-with-a-cost became achievements unlocked
  at a threshold; «سلسلة النشاط»+flame became «انتظام الدراسة»+calendar; the
  star jar became a section index; an invented «رضا الطلّاب 4.2/5» left the
  quality demo. App side: sidebar, gamification page, tier/rarity labels and
  the XP abbreviation re-voiced (API untouched). Exam and assignment screens
  are now silent regardless of preference. DESIGN.md carries the new voice
  amendment.
- **S2 — phone scroll.** The headline pin ran on every width: nine bands held
  a 1.7-screen sticky runway on a phone. Pinned bands are now desktop +
  fine-pointer only (CSS and the mirrored `PINNED_Q`); 390px document
  **26 245px → 16 969px**, every stage `static`, desktop pins preserved.
  Plus `100vh→100dvh`, a hero cue that no longer covers the art note, and a
  46px small-button floor.
- **S3 — numerals.** `formatPercent(fraction)` (clamps, refuses NaN/∞) and
  `bidi()` added to the ONE existing formatter; 25 number tests; a new
  `census-numbers.mjs` that fails on crash strings / mixed numerals / double
  signs — **0 findings on every public page at 390 and 1440**.
- **S4 — overlap/clipping.** Audit fixes: `.prf-caption` got a real layout
  (its spans had no CSS at all — 68 findings on /campus → 0); `.guest-join-row`
  CTAs 36→44px (/colleges 16 → 0); public mobile-menu CTAs 36→44px.
  **Audit clean (0 findings, 7 widths × 2 themes) on: `/`, `/capabilities`,
  `/colleges`, `/campus`, `/legal/privacy`.**
- **S5 — patterns.** `/__design` verified as the live catalogue (19 sections,
  including loading/empty/error, page headers, tables, layers) in both themes.
  Design gates all green: colors --strict, raw-css --strict, motion, icons,
  csp, tokens, zero-trace.

## Gate status (measured this session)

| check | result |
|---|---|
| `tsc -b` (frontend) | clean |
| `npm run build -w frontend` | pass |
| bundle gate | **852.0 KB gz total ≤ 878** · entry 50.8 ≤ 92 · pdf 95.4 ≤ 110 |
| frontend vitest | **3046/3046 pass, 253 files** (the one failure — `r369-icons.test.ts` pinning `icon:'trophy'` — was re-pinned to the new intent, then the FULL suite was re-run green) |
| numbers.test.ts | 25/25 |
| sound-quiet-routes.test.ts | 7/7 |
| overlap audit | 0 on the 5 pages listed above; see residual below |
| numeral census | 0 on all 15 public routes × 2 widths |
| colors / raw-css / motion / icons / csp / tokens | pass |
| zero-trace | pass |

## Residual (honest)

1. **`/help` — 84 audit findings.** Cause measured: they appear only after the
   page's lazily-mounted demo-accounts panel («خمسة أدوار») is in the DOM; the
   panel's text then intersects the FAQ list. Not reproducible at load, so it
   needs its own slice with the panel's CSS (outside today's time box).
2. **`/__design` — 28 findings.** The stack demo's banner
   (`r323d-stackdemo-banner`) covers the demo modal's close button — a
   catalogue-page layering defect, not a product one.
3. **`/about` at 320 — 2 findings.** Two inline legal links in a paragraph
   read as overlapping at exactly 320px; needs a 20-minute look at that
   paragraph's line box.
4. **Authenticated role pages were not audited/censused** — they need a live
   backend + accounts, and `backend/**` is the remote agent's zone.
5. **S5 consolidation (dedupe/jscpd/knip sweep) was not performed.** The
   catalogue was verified and the gates are green; deleting near-duplicate
   CSS/components is a separate, lead-owned slice (`scripts/deadcode/**` is
   lead-only per AGENTS.md).
6. Keyboard-open form layouts were not exercised on a real device.

## Requests for the remote agent

See `REQUESTS-FOR-REMOTE.md`.
