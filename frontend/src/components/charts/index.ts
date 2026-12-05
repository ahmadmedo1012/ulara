/**
 * Chart primitives — the ULARA data-viz language.
 *
 * Two tiers:
 * · House SVG charts (no chart library, bundle discipline): ULChart
 *   (bars+trend, r389), ULLineChart (one series over time), ULDonut
 *   (part-of-whole, direct labels) — plus ChartState, the loading /
 *   empty / error seats that hold the card's shape.
 * · ChartFrame — the a11y wrapper every canvas chart wears
 *   (role="img" + sr data table), with lib/chartTheme providing the
 *   canvas plugin set for interactive/multi-series cases.
 */
export { ChartFrame } from './ChartFrame';
export { ULChart } from './ULChart';
export { ULLineChart } from './ULLineChart';
export { ULDonut } from './ULDonut';
export { ChartState, type ChartStateKind } from './ChartState';
export { niceCeiling } from './chartGeometry';
