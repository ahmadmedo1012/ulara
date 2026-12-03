/**
 * ULChart — the calm academic bar+trend chart (r389 data-viz seat).
 *
 * ONE responsive SVG, no chart library (bundle discipline): a paper
 * card, hairline grid, indigo bars with the ONE amber highlight, an
 * amber trend thread across the values, Arabic axis labels. This is
 * the ULARA visualisation voice — «مخطوطة أكاديمية» — measured, not
 * dramatic; the r389 study's dimension-8 gap closed in our own
 * language (duotone ink + amber, no neon).
 *
 * Geometry contract:
 * · the viewBox width tracks the figure's measured width (260-720), so
 *   type stays 1:1 with the page from 320 to 1920; 560 is the
 *   pre-measure default.
 * · RTL-aware axis: the reading order follows the document
 *   direction — in RTL the first datum lands on the RIGHT edge.
 *   Pass `dir="ltr"` to force left-to-right reading.
 * · The y-axis scales 0 → a nice ceiling (1/2/5 × 10^n) so the
 *   grid never lies about magnitude.
 * · The trend line is a 2-point moving average of the SAME series —
 *   it adds reading comfort, never invents data.
 *
 * Accessibility contract (the house ChartFrame rules):
 * · role="img" via <ChartFrame>, named by `title`;
 * · a visually-hidden data table carries the real values;
 * · `caption` is announced right after the image role and shown as
 *   the visible figcaption.
 *
 * Motion: bars rise and the line inks itself in, once, on the
 * ambient register — fully still under prefers-reduced-motion
 * (the kill switch lives in styles/charts/ul-chart.css).
 *
 * Tokens only: fills resolve var(--accent)/var(--gold),
 * grid var(--chart-grid), text var(--chart-text) — light/dark
 * parity is the cascade's job, not this file's.
 */
import { useEffect, useRef, useState, type ReactNode, type SVGProps } from 'react';
import { ChartFrame } from './ChartFrame';
import '../../styles/charts/ul-chart.css';

type ULChartDatum = {
  label: string;
  value: number;
  highlight?: boolean;
};

type ULChartProps = {
  /** One datum per bar, in reading order (RTL-aware). */
  data: ULChartDatum[];
  /** The chart's accessible name AND its visible heading. */
  title: string;
  /** One calm sentence under the chart (also the sr summary). */
  caption?: string;
  /** Force the reading direction; defaults to the document's. */
  dir?: 'rtl' | 'ltr';
  className?: string;
  /** Draw the calm moving-average thread (default true). Turn off when
   * the bars are categories with no order (faculties, courses). */
  trend?: boolean;
  /** Print each bar's value above it (default false). */
  values?: boolean;
  /** Seat the chart inside a framed section: no card, no padding, the
   * title stays for screen readers only (the section already names it). */
  bare?: boolean;
};

/* axis labels are ellipsised to their band in the drawing only; the
   full text lives in the sr data table */
/* a first word every label shares ("كلية …") carries no information on
   the axis: the drawing drops it, the sr table keeps it whole */
function stripSharedLead(labels: string[]): string[] {
  if (labels.length < 2) return labels;
  const lead = labels[0]?.split(' ')[0] ?? '';
  if (!lead || !labels.every((l) => l.startsWith(`${lead} `) && l.length > lead.length + 1)) return labels;
  return labels.map((l) => l.slice(lead.length + 1));
}

/* greedy word wrap into at most two lines of `max` chars; the second
   line is ellipsised when it still overflows */
function wrap2(t: string, max: number): string[] {
  if (t.length <= max) return [t];
  const words = t.split(' ');
  let first = '';
  let i = 0;
  while (i < words.length && `${first} ${words[i]}`.trim().length <= max) {
    first = `${first} ${words[i]}`.trim();
    i += 1;
  }
  if (!first) return [clipTo(t, max)];
  return [first, clipTo(words.slice(i).join(' '), max)];
}

const clipTo = (t: string, max: number): string => (t.length > max ? `${t.slice(0, Math.max(max - 1, 1))}…` : t);

/* the drawing space: the viewBox WIDTH follows the figure's measured
   width (so type stays 1:1 with the page at 320 and at 1920), the
   height follows from it. 560 is the pre-measure / SSR / jsdom width. */
const VB_W_DEFAULT = 560;
const VB_W_MIN = 260;
const VB_W_MAX = 720;
const PAD_X_WIDE = 44;
const PAD_X_NARROW = 30; /* below 400px the axis captions tuck in */
const PAD_TOP = 24;
const PAD_BOTTOM = 44;
const GRID_ROWS = 4;
const vbHeight = (w: number): number => Math.round(Math.min(320, Math.max(220, w * 0.54)));

/** Round the axis ceiling up to a calm 1/2/5 × 10^n rung. */
function niceCeiling(max: number): number {
  if (max <= 0) return 1;
  const exp = Math.floor(Math.log10(max));
  const base = 10 ** exp;
  const mant = max / base;
  const step = mant <= 1 ? 1 : mant <= 2 ? 2 : mant <= 5 ? 5 : 10;
  return step * base;
}

export function ULChart({
  data,
  title,
  caption,
  dir,
  className,
  trend: showTrend = true,
  values: showValues = false,
  bare = false,
}: ULChartProps): JSX.Element {
  const figRef = useRef<HTMLElement | null>(null);
  const [measured, setMeasured] = useState(VB_W_DEFAULT);
  useEffect(() => {
    const el = figRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return undefined;
    const ro = new ResizeObserver(() => {
      const cs = getComputedStyle(el);
      const inner = el.clientWidth - parseFloat(cs.paddingInlineStart || '0') - parseFloat(cs.paddingInlineEnd || '0');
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
  const bandW = plotW / Math.max(data.length, 1);
  const barW = Math.min(bandW * 0.52, 46);
  const radius = Math.min(6, barW / 4);

  /* reading order: RTL walks the axis right → left */
  /* bar centres sit in the MIDDLE of their band, so a bar never
     hangs past the plot edge over the axis captions */
  const xAt = (i: number): number => {
    const off = (i + 0.5) * bandW;
    return rtl ? VB_W - PAD_X - off : PAD_X + off;
  };
  const yAt = (v: number): number => PAD_TOP + plotH * (1 - v / max);

  const axisLabels = stripSharedLead(data.map((d) => d.label));
  const points = data.map((d, i) => ({ x: xAt(i), y: yAt(d.value) }));

  /* centred moving average — the calm trend thread (2-point at the
   edges, 3-point in the middle; clamped, never invented) */
  const trend = data.map((d, i) => {
    const prev = i > 0 ? data[i - 1]?.value : undefined;
    const next = i < data.length - 1 ? data[i + 1]?.value : undefined;
    const window = [prev, d.value, next].filter(
      (v): v is number => typeof v === 'number',
    );
    return window.reduce((s, v) => s + v, 0) / window.length;
  });
  const trendPath = trend
    .map((v, i) => {
      const p = points[i];
      if (!p) return '';
      return `${i === 0 ? 'M' : 'L'}${p.x.toFixed(1)} ${yAt(v).toFixed(1)}`;
    })
    .join(' ');

  const gridLines = Array.from({ length: GRID_ROWS + 1 }, (_, r) => {
    const y = PAD_TOP + (plotH * r) / GRID_ROWS;
    return { y, value: max * (1 - r / GRID_ROWS) };
  });

  const svg = (props?: SVGProps<SVGSVGElement>): ReactNode => (
    <svg
      viewBox={`0 0 ${VB_W} ${VB_H}`}
      className="ul-chart-svg"
      role="presentation"
      aria-hidden="true"
      focusable="false"
      preserveAspectRatio="xMidYMid meet"
      {...props}
    >
      {/* hairline grid + quiet value captions */}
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

      {/* the bars — indigo ink, the ONE amber highlight */}
      {data.map((d, i) => {
        const p = points[i];
        if (!p) return null;
        const y = yAt(d.value);
        return (
          <rect
            key={`bar-${i}`}
            className={d.highlight ? 'ul-chart-bar ul-chart-bar--highlight' : 'ul-chart-bar'}
            x={p.x - barW / 2}
            y={y}
            width={barW}
            height={PAD_TOP + plotH - y}
            rx={radius}
          />
        );
      })}

      {/* the calm trend thread over the same values */}
      {showTrend && <path className="ul-chart-line" d={trendPath} pathLength={1} />}

      {showValues && data.map((d, i) => {
        const p = points[i];
        if (!p) return null;
        return (
          <text
            key={`val-${i}`}
            className="ul-chart-value ul-chart-value--bar"
            x={p.x}
            y={yAt(d.value) - 6}
            textAnchor="middle"
          >
            {d.value}
          </text>
        );
      })}

      {/* Arabic axis labels */}
      {data.map((d, i) => {
        const p = points[i];
        if (!p) return null;
        const lines = wrap2(axisLabels[i] ?? d.label, Math.max(Math.floor(bandW / 6.5), 5));
        return (
          <text
            key={`label-${i}`}
            className="ul-chart-label"
            x={p.x}
            y={VB_H - (lines.length > 1 ? 30 : 18)}
            textAnchor="middle"
            direction={rtl ? 'rtl' : 'ltr'}
          >
            {lines.map((ln, k) => (
              <tspan key={k} x={p.x} dy={k === 0 ? 0 : 15}>{ln}</tspan>
            ))}
          </text>
        );
      })}
    </svg>
  );

  return (
    <figure ref={figRef} className={['ul-chart', bare ? 'ul-chart--bare' : '', className ?? ''].filter(Boolean).join(' ')}>
      <h3 className={bare ? 'ul-chart-title visually-hidden' : 'ul-chart-title'}>
        {title}
      </h3>
      <ChartFrame
        ariaLabel={title}
        summary={caption}
        table={{
          caption: title,
          columns: [rtl ? 'البند' : 'Item', rtl ? 'القيمة' : 'Value'],
          rows: data.map((d) => [d.label, d.value]),
        }}
      >
        {svg()}
      </ChartFrame>
      {caption !== undefined && <figcaption className="ul-chart-caption">{caption}</figcaption>}
    </figure>
  );
}
