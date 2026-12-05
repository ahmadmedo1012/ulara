# #43 — profile 70 % fill: DOM-verified closed (r395-A)

Date: 2026-12-05 · Route: `/student/profile` · Built bundle, preview :5312 · Playwright + mock transport (STUDENT)

## Probe 1 — rendered fill width vs value (`probes/fill-verify.tmp.mts`)

Measured on the settled hero meter (`.r305p-hero-meter`):

```json
{
  "railWidth": 220,
  "fillWidth": 154,
  "ratio": 0.7,
  "readout": "70٪"
}
```

- Fill ratio = **0.700 exactly** — the rendered fill width EQUALS the value; the
  reviewer's round-0b «≈25 %» reading was the reveal transient (the meter rides
  the page reveal; measuring before settle under-reports, same class as the
  sweep-contrast opacity artifact filed at 4f6044c1).
- 100 % maps to `scaleX(1)` = full track (same transform mechanism,
  `ProgressBar` in `components/primitives/index.tsx` — proportional by
  construction; the 0.7 reading confirms the pipeline end-to-end).

## Probe 2 — fill token ink vs the rail (`probes/fill-contrast.tmp.mts`)

Fill = `var(--neutral-0)` (the band's own fg pole, per the r395 round-0 fix in
`styles/student/ds-supplemental.css`); rail = `color-mix(neutral-0 14 %, transparent)`
blended over the deep band. Computed contrast:

| theme | fill | rail (computed) | fill vs rail |
|---|---|---|---|
| light | `rgb(255,255,255)` | `color(srgb 1 1 1 / 0.14)` over the ink band | **10.79 : 1** |
| dark | `rgb(30,27,61)` | `color(srgb 0.118 0.106 0.239 / 0.14)` over the cream band | **11.06 : 1** |

Both ≥ 3:1 (non-text graphic, WCAG 1.4.11) — **token ink ≥3:1 confirmed**.

## Verdict

#43 CLOSED: fill = value, proportionality verified, AA-safe ink both themes.
No code change needed; the fix landed in the round-0 honest-data cluster
(`ds-supplemental.css` band-safe seat + `ProfilePage` tier-color removal).
