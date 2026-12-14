/**
 * DrawnRing — the house stroke-drawn progress ring (chart-class media).
 *
 * Family: Ledger's ProgressRing and ULDonut — REAL data drawn as SVG
 * stroke geometry, never decoration. This variant is the small
 * instrument ring on the pathLength=100 draw contract: the fill's
 * dasharray/dashoffset are normalised to 0–100 so a CSS keyframe can
 * sweep the arc from the full track to the real offset (the gentle
 * spring draw; the reduced-motion twin rests at the real value).
 *
 * A11y contract: the geometry is aria-hidden chart media; the CALL SITE
 * owns the accessible surface — a wrapper with role="img" (or
 * progressbar) and the honest Arabic label carrying the datum
 * (components/student/DayLine.tsx `dline-ring` is the reference seat).
 * Same rule as ChartFrame: the name lives outside the geometry.
 */

/** 0–100; non-finite values clamp to an honest 0 (ProgressBar contract). */
export function DrawnRing({ pct }: { pct: number }) {
  const v = Number.isFinite(pct) ? Math.max(0, Math.min(100, pct)) : 0;
  return (
    <svg viewBox="0 0 56 56" aria-hidden="true" focusable="false">
      <circle className="dline-ring-track" cx="28" cy="28" r="24" />
      <circle
        className="dline-ring-fill"
        cx="28"
        cy="28"
        r="24"
        pathLength={100}
        style={{
          strokeDasharray: 100,
          strokeDashoffset: 100 - v,
        }}
      />
    </svg>
  );
}
