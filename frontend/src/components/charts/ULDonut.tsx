/**
 * ULDonut — the calm academic part-of-whole chart (r395 data-viz
 * language, sibling of ULChart r389).
 *
 * ONE responsive SVG, no chart library: a paper card, few segments
 * (the house series tokens chart-1…chart-6), the value in the centre
 * (--type-metric voice), and DIRECT labels — a labelled row list
 * beside (wide) / below (narrow) the ring instead of a legend. There
 * is no colour decoding: every segment's row names its part and its
 * share through the ONE formatter.
 *
 * Rules the language enforces:
 * · ≤6 parts — merge the tail into «أخرى» at the CALL SITE; a donut
 *   with nine slices is a bar chart wearing a costume.
 * · parts must sum to a meaningful whole — this chart never normalises
 *   silently: it draws shares of the row sum and the sr table states
 *   both the part and the whole.
 *
 * Accessibility: ChartFrame's contract — role="img" named by `title`,
 * a visually-hidden data table, summary prose. Motion: one quiet
 * sweep-in, still under prefers-reduced-motion.
 */
import { ChartFrame } from './ChartFrame';
import { formatNum, formatPercent } from '../../utils/numbers';
import '../../styles/charts/ul-chart.css';

type ULDonutDatum = {
  label: string;
  value: number;
  /** Optional house series seat (1-6); default walks the palette in order. */
  series?: 1 | 2 | 3 | 4 | 5 | 6;
};

type ULDonutProps = {
  data: ULDonutDatum[];
  /** The chart's accessible name AND its visible heading. */
  title: string;
  /** One calm sentence under the chart (also the sr summary). */
  caption?: string;
  /** Centre value — already formatted by the caller's formatter path. */
  centerValue: string;
  /** Centre caption (e.g. «إجمالي المتدربين»). */
  centerLabel: string;
  className?: string;
  /** Seat inside a framed section: no card, sr-only title. */
  bare?: boolean;
};

export function ULDonut({
  data,
  title,
  caption,
  centerValue,
  centerLabel,
  className,
  bare = false,
}: ULDonutProps): JSX.Element {
  const total = data.reduce((s, d) => s + d.value, 0);
  const R = 54;
  const C = 2 * Math.PI * R;
  let acc = 0;
  const segments = data.map((d, i) => {
    const frac = total > 0 ? d.value / total : 0;
    const seg = {
      ...d,
      series: d.series ?? ((i % 6) + 1) as ULDonutDatum['series'],
      dash: frac * C,
      offset: -acc * C,
      pct: frac,
    };
    acc += frac;
    return seg;
  });

  return (
    <figure
      className={['ul-chart ul-chart--donut', bare ? 'ul-chart--bare' : '', className ?? '']
        .filter(Boolean)
        .join(' ')}
    >
      <h3 className={bare ? 'ul-chart-title visually-hidden' : 'ul-chart-title'}>{title}</h3>
      <div className="ul-donut-body">
        <ChartFrame
          ariaLabel={title}
          summary={caption}
          table={{
            caption: title,
            columns: ['الجزء', 'العدد', 'النسبة'],
            rows: data.map((d) => [
              d.label,
              formatNum(d.value, { maximumFractionDigits: 0 }),
              formatPercent(total > 0 ? d.value / total : 0, 1),
            ]),
          }}
        >
          <svg
            viewBox="0 0 140 140"
            className="ul-donut-svg"
            role="presentation"
            aria-hidden="true"
            focusable="false"
          >
            <circle className="ul-donut-track" cx="70" cy="70" r={R} />
            {segments.map((s, i) =>
              s.dash > 0 ? (
                <circle
                  key={`seg-${i}`}
                  className={`ul-donut-seg ul-donut-seg--${s.series}`}
                  cx="70"
                  cy="70"
                  r={R}
                  strokeDasharray={`${s.dash.toFixed(2)} ${(C - s.dash).toFixed(2)}`}
                  strokeDashoffset={s.offset.toFixed(2)}
                  pathLength={undefined}
                  style={{ animationDelay: `${i * 60}ms` }}
                />
              ) : null,
            )}
            <text className="ul-donut-center-value" x="70" y="68" textAnchor="middle">
              {centerValue}
            </text>
            <text className="ul-donut-center-label" x="70" y="86" textAnchor="middle">
              {centerLabel}
            </text>
          </svg>
        </ChartFrame>
        {/* direct labels: the row list IS the legend, with real numbers */}
        <ul className="ul-donut-rows" role="presentation">
          {segments.map((s, i) => (
            <li key={`row-${i}`} className="ul-donut-row">
              <span className={`ul-donut-swatch ul-donut-seg--${s.series}`} aria-hidden="true" />
              <span className="ul-donut-row-label">{s.label}</span>
              <span className="ul-donut-row-value">
                {formatNum(s.value, { maximumFractionDigits: 0 })}
                <span className="ul-donut-row-pct" dir="ltr">
                  {' '}
                  {formatPercent(s.pct, 1)}
                </span>
              </span>
            </li>
          ))}
        </ul>
      </div>
      {caption !== undefined && <figcaption className="ul-chart-caption">{caption}</figcaption>}
    </figure>
  );
}
