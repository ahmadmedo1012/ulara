/**
 * SpringCurve — the Life Lab's spring specimen, drawn as CHART media.
 *
 * One SVG polyline over the 1.0 rest line, built from the sampled points of
 * a `linear()` spring (the numbers the engine actually animates with, not
 * an approximation). It lives under components/charts/ on purpose: the icon
 * gate treats every raw <svg> outside the chart/illustration families as ad
 * hoc iconography in a page, and a data curve is chart-class media — the
 * same category as ULChart/ULLineChart/ULDonut, with its own role="img" and
 * a real aria-label.
 *
 * Motion: none of its own — the caller re-reads the tokens and re-renders.
 */
type SpringCurveProps = {
  /** Sampled spring values in time order (0 → settle, may overshoot > 1). */
  points: number[];
  /** Accessible name, e.g. «منحنى النابض gentle». */
  label: string;
  /** CSS class from the calling sheet (sizing/ground live there). */
  className?: string;
  width?: number;
  height?: number;
};

export function SpringCurve({
  points,
  label,
  className,
  width = 280,
  height = 96,
}: SpringCurveProps): JSX.Element {
  const pad = 10;
  const maxV = Math.max(1, ...points) * 1.04;
  const yAt = (v: number): number => height - pad - (v / maxV) * (height - 2 * pad);
  const path = points.map((v, i) => {
    const x = (i / Math.max(1, points.length - 1)) * (width - 2 * pad) + pad;
    return `${x.toFixed(1)},${yAt(v).toFixed(1)}`;
  });
  const rest = yAt(1);

  return (
    <svg
      className={className}
      viewBox={`0 0 ${width} ${height}`}
      role="img"
      aria-label={label}
      focusable="false"
    >
      <line
        x1={pad}
        y1={rest}
        x2={width - pad}
        y2={rest}
        stroke="currentColor"
        strokeOpacity="0.18"
        strokeDasharray="4 4"
      />
      {path.length > 1 && (
        <polyline
          points={path.join(' ')}
          fill="none"
          stroke="var(--w-amber)"
          strokeWidth="2.5"
          strokeLinejoin="round"
          strokeLinecap="round"
        />
      )}
    </svg>
  );
}
