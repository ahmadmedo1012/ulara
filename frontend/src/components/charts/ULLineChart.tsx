/**
 * ULLineChart — the calm academic line/series chart (r395 data-viz
 * language, sibling of ULChart r389).
 *
 * ONE responsive SVG, no chart library (bundle discipline): a paper
 * card, hairline grid, ONE indigo series line with a quiet area wash,
 * the ONE amber highlight on the peak datum, direct value labels on
 * the first/last points (direct labelling over legends — there is
 * nothing to legend in a single series), Arabic axis labels. Shares
 * ULChart's geometry contract via chartGeometry.
 *
 * Geometry contract (identical to ULChart):
 * · the viewBox width tracks the figure's measured width (260-720);
 * · RTL-aware axis: the first datum lands on the RIGHT edge (pass
 *   `dir="ltr"` to force);
 * · the y-axis scales 0 → a nice ceiling (1/2/5 × 10^n).
 *
 * Accessibility: ChartFrame's contract — role="img" named by `title`,
 * a visually-hidden data table with the real values, summary prose.
 *
 * Motion: the line inks itself in once — still under
 * prefers-reduced-motion (kill switch in ul-chart.css).
 *
 * When to use which house chart (selection guidance, r395):
 * · ULChart      — categorical comparison (bars) with optional trend;
 * · ULLineChart  — ONE ordered series over time (days, weeks, semesters);
 * · ULDonut      — one whole split into few parts (≤6, direct labels);
 * · Chart.js + chartTheme — interactive/multi-series canvases where
 *   tooltips across many datasets earn the weight.
 */
import { useEffect, useRef, useState } from 'react';
import { ChartFrame } from './ChartFrame';
import { formatNum } from '../../utils/numbers';
import {
  niceCeiling,
  stripSharedLead,
  wrap2,
  VB_W_DEFAULT,
  VB_W_MIN,
  VB_W_MAX,
  PAD_X_WIDE,
  PAD_X_NARROW,
  PAD_TOP,
  PAD_BOTTOM,
  GRID_ROWS,
  vbHeight,
} from './chartGeometry';
import '../../styles/charts/ul-chart.css';

type ULLineDatum = {
  label: string;
  value: number;
};

type ULLineChartProps = {
  /** One datum per point, in reading order (RTL-aware). */
  data: ULLineDatum[];
  /** The chart's accessible name AND its visible heading. */
  title: string;
  /** One calm sentence under the chart (also the sr summary). */
  caption?: string;
  /** Force the reading direction; defaults to the document's. */
  dir?: 'rtl' | 'ltr';
  className?: string;
  /** Quiet area wash under the line (default true). */
  area?: boolean;
  /** Direct value labels on first/last points (default true). */
  pointValues?: boolean;
  /** Seat inside a framed section: no card, sr-only title. */
  bare?: boolean;
  /** Column header for the sr table's value axis (e.g. «ساعة»). */
  valueUnit?: string;
};

export function ULLineChart({
  data,
  title,
  caption,
  dir,
  className,
  area = true,
  pointValues = true,
  bare = false,
  valueUnit = 'القيمة',
}: ULLineChartProps): JSX.Element {
  const figRef = useRef<HTMLElement | null>(null);
  const [measured, setMeasured] = useState(VB_W_DEFAULT);
  useEffect(() => {
    const el = figRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return undefined;
    const ro = new ResizeObserver(() => {
      const cs = getComputedStyle(el);
      const inner =
        el.clientWidth - parseFloat(cs.paddingInlineStart || '0') - parseFloat(cs.paddingInlineEnd || '0');
      if (inner > 0) setMeasured(Math.round(Math.min(VB_W_MAX, Math.max(VB_W_MIN, inner))));
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const VB_W = measured;
  const VB_H = vbHeight(VB_W);
  const PAD_X = VB_W < 400 ? PAD_X_NARROW : PAD_X_WIDE;
  const rtl = (dir ?? (typeof document === 'undefined' ? 'rtl' : document.documentElement.dir || 'rtl')) !== 'ltr';

  const max = niceCeiling(Math.max(...data.map((d) => d.value), 0));
  const plotW = VB_W - PAD_X * 2;
  const plotH = VB_H - PAD_TOP - PAD_BOTTOM;
  const step = data.length > 1 ? plotW / (data.length - 1) : 0;
  const xAt = (i: number): number => {
    const off = i * step;
    return rtl ? VB_W - PAD_X - off : PAD_X + off;
  };
  const yAt = (v: number): number => PAD_TOP + plotH * (1 - (max ? v / max : 0));

  const points = data.map((d, i) => ({ x: xAt(i), y: yAt(d.value) }));
  const linePath = points.map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ');
  const areaPath =
    points.length > 1
      ? `${linePath} L${(rtl ? VB_W - PAD_X : PAD_X + plotW).toFixed(1)} ${(PAD_TOP + plotH).toFixed(1)} L${(
          rtl ? PAD_X : PAD_X + plotW
        ).toFixed(1)} ${(PAD_TOP + plotH).toFixed(1)} Z`
      : '';

  /* the ONE amber highlight: the peak datum (ties → the first) */
  const peakIdx = data.reduce((best, d, i) => (d.value > (data[best]?.value ?? -Infinity) ? i : best), 0);

  const gridLines = Array.from({ length: GRID_ROWS + 1 }, (_, r) => {
    const y = PAD_TOP + (plotH * r) / GRID_ROWS;
    return { y, value: max * (1 - r / GRID_ROWS) };
  });

  const axisLabels = stripSharedLead(data.map((d) => d.label));
  const first = points[0];
  const last = points[points.length - 1];

  return (
    <figure
      ref={figRef}
      className={['ul-chart', bare ? 'ul-chart--bare' : '', className ?? ''].filter(Boolean).join(' ')}
    >
      <h3 className={bare ? 'ul-chart-title visually-hidden' : 'ul-chart-title'}>{title}</h3>
      <ChartFrame
        ariaLabel={title}
        summary={caption}
        table={{
          caption: title,
          columns: [rtl ? 'المحور' : 'Axis', valueUnit],
          rows: data.map((d) => [d.label, formatNum(d.value, { maximumFractionDigits: 1 })]),
        }}
      >
        <svg
          viewBox={`0 0 ${VB_W} ${VB_H}`}
          className="ul-chart-svg"
          role="presentation"
          aria-hidden="true"
          focusable="false"
          preserveAspectRatio="xMidYMid meet"
        >
          {gridLines.map(({ y, value }, r) => (
            <g key={`grid-${r}`}>
              <line
                className={r === GRID_ROWS ? 'ul-chart-axis' : 'ul-chart-grid'}
                x1={PAD_X}
                x2={VB_W - PAD_X}
                y1={y}
                y2={y}
              />
              <text
                className="ul-chart-value"
                x={rtl ? VB_W - PAD_X + 8 : PAD_X - 8}
                y={y + 4}
                textAnchor={rtl ? 'start' : 'end'}
              >
                {value % 1 === 0 ? value : value.toFixed(1)}
              </text>
            </g>
          ))}

          {area && areaPath && <path className="ul-chart-area" d={areaPath} />}

          <path className="ul-chart-thread" d={linePath} pathLength={1} />

          {points.map((p, i) => (
            <circle
              key={`pt-${i}`}
              className={i === peakIdx ? 'ul-chart-dot ul-chart-dot--peak' : 'ul-chart-dot'}
              cx={p.x}
              cy={p.y}
              r={i === peakIdx ? 4.5 : 3}
            />
          ))}

          {pointValues && first && (
            <text className="ul-chart-value ul-chart-value--bar" x={first.x} y={first.y - 10} textAnchor="middle">
              {formatNum(data[0]?.value ?? 0, { maximumFractionDigits: 1 })}
            </text>
          )}
          {pointValues && last && points.length > 1 && (
            <text className="ul-chart-value ul-chart-value--bar" x={last.x} y={last.y - 10} textAnchor="middle">
              {formatNum(data[data.length - 1]?.value ?? 0, { maximumFractionDigits: 1 })}
            </text>
          )}

          {data.map((d, i) => {
            const p = points[i];
            if (!p) return null;
            const lines = wrap2(axisLabels[i] ?? d.label, Math.max(Math.floor((step || plotW) / 6.5), 5));
            return (
              <text
                key={`label-${i}`}
                className="ul-chart-label"
                x={p.x}
                y={VB_H - (lines.length > 1 ? 30 : 18)}
                textAnchor={points.length === 1 ? 'middle' : i === 0 ? (rtl ? 'end' : 'start') : i === data.length - 1 ? (rtl ? 'start' : 'end') : 'middle'}
                direction={rtl ? 'rtl' : 'ltr'}
              >
                {lines.map((ln, k) => (
                  <tspan key={k} x={p.x} dy={k === 0 ? 0 : 15}>
                    {ln}
                  </tspan>
                ))}
              </text>
            );
          })}
        </svg>
      </ChartFrame>
      {caption !== undefined && <figcaption className="ul-chart-caption">{caption}</figcaption>}
    </figure>
  );
}
