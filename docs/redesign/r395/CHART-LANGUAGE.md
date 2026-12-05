# r395 — the ULARA data-viz language (charts)

Owner lane: lead. Files: `frontend/src/components/charts/**`,
`frontend/src/styles/charts/ul-chart.css` (+ tests
`frontend/tests/unit/Charts-r395-language.test.tsx`).

## The two tiers

1. **House SVG charts** (no chart library — bundle discipline):
   - `ULChart` (r389) — categorical bars + optional trend thread,
     the ONE amber highlight, RTL axis.
   - `ULLineChart` (r395) — ONE ordered series over time: indigo
     thread, quiet area wash, amber peak dot, **direct value labels on
     the first/last points** (direct labelling over legends), RTL
     axis, sr data table.
   - `ULDonut` (r395) — part-of-whole, ≤6 parts (merge the tail into
     «أخرى» at the call site), centre metric voice, **direct labelled
     rows instead of a legend** (the row list carries the real number
     AND its share through the ONE formatter).
   - `ChartState` (r395) — loading/empty/error seats that hold the
     card's shape (title + min-height → ~0 CLS on resolve); composes
     `ChartSkeleton`/`EmptyState`/`ErrorState` unmodified; the retry
     button never sits inside a `role="img"`.
2. **Canvas charts** — Chart.js + `lib/chartTheme.ts` for interactive
   and multi-series cases (owner/quality dashboards). The plugin set
   (DOM tooltip, fading grid, gradient fill, centre label) stays as is.

## Palette law

Series resolve the token ramps only: `--chart-1…--chart-6`
(`--accent` royal is series 1; amber `--chart-6` is the signal series;
mint/rose are the success/danger pair). No raw hex anywhere in the
sheet — the colour gate holds. Colour-blind pairing rule: never
encode meaning in hue alone — every house chart pairs colour with a
direct text label or a position/length cue, and every chart carries
the sr data table (the CB-safe fallback is the table, not a palette).

## Chart-type selection (from ui-ux-pro-max chart domain + house voice)

| question | house answer |
|---|---|
| compare categories | `ULChart` bars |
| one series over time | `ULLineChart` |
| part of a whole (≤6 parts) | `ULDonut` |
| KPI vs target | big numeral + `formatPercent`, target as TEXT beside it (bullet-chart guidance; no gauges) |
| multi-series interactive | Chart.js + chartTheme inside `ChartFrame` |
| never | gauges/thermometers, red→green gradients, 3-D, dual axes, word clouds |

## States (every chart, no exceptions)

- **loading** — `ChartState state="loading"` (silent geometry, no
  shimmer lie about shape) → swaps at ~0 CLS.
- **empty** — honest Arabic copy («لا توجد بيانات كافية للرسم بعد»),
  mascot allowed here and only here; never a fake 0.
- **error** — `ErrorState` + retry, outside the image role.
- **reduced motion** — every entrance animation has its kill switch
  in `ul-chart.css`.
- **numbers** — axis/labels/tables through `formatNum` /
  `formatPercent` only («٪» house spelling).

## Applying to the families

teacher analytics, quality, owner, admin, student grades/progress:
prefer the house SVG charts for simple series; keep Chart.js only
where interaction earns it. Sub-agent A consumes these primitives as
they are; missing archetypes go through `HANDOFF.md`, not ad-hoc
restyles.
