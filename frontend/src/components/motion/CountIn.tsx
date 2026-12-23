import { useEffect, useRef, useState } from 'react';
import { useReducedMotion } from './useReducedMotion';
import { formatNum } from '../../utils/numbers';
import { countValues } from '../../lib/life/life';

/**
 * Read a --motion-duration-* token as milliseconds. Production CSS
 * can serialize 260ms as .26s; a missing token differs from 0ms.
 */
function motionTokenMs(token: string): number | undefined {
  if (typeof document === 'undefined') return undefined;
  const raw = getComputedStyle(document.documentElement).getPropertyValue(token).trim();
  const time = Number.parseFloat(raw);
  if (!Number.isFinite(time) || time < 0) return undefined;
  if (raw.endsWith('ms')) return time;
  return raw.endsWith('s') ? time * 1000 : undefined;
}

/**
 * CountIn — the in-app data edition of the count-up reveal (the shared
 * components/CountUp is marketing-only by contract). Animates the numeric
 * reveal once on mount with an exponential ease-out at
 * --motion-duration-stat, then settles on the real value; any later
 * value change renders instantly. Reduced motion → the settled value.
 *
 * r341/A-Medic: this component was byte-copied between the student
 * DashboardPage (wave 4-a's original) and QualityPages (wave 5-c's
 * replication, its header naming this promotion as the plan: "extracting
 * a shared hook would mean touching DashboardPage, which is outside
 * this wave's file scope"). The motion kit is that home — both sheets
 * consumers already import their reduced-motion gate from this barrel.
 * Counts use LIFE's shared 20 Hz scheduler and the same ease-out curve.
 * (CourseDetailPage's useCountUp stays local by design: it counts
 * from zero with a different easing curve and integer rounding.)
 */
export function CountIn({ value, suffix = '' }: { value: number; suffix?: string }) {
  const reducedMotion = useReducedMotion();
  // r424-F7: the animated span is painted TWICE on mount — `display`
  // seeds the real value (a first paint digit, e.g. «83.2») and
  // `useEffect` starts the count from 0 a frame later, which the eye
  // reads as the number jumping UP then counting in. The seed now
  // derives from the gate state: reduced-motion (or a non-finite
  // value) seeds at the settled value, otherwise at 0 so the ring's
  // numeral sweeps 0 → datum exactly like its arc stroke does.
  const seed = reducedMotion || !Number.isFinite(value) ? value : 0;
  const [display, setDisplay] = useState(seed);
  const settled = useRef(false);
  const previousValue = useRef(value);

  useEffect(() => {
    const changed = !Object.is(previousValue.current, value);
    previousValue.current = value;
    if (settled.current || changed || reducedMotion || !Number.isFinite(value)) {
      settled.current = true;
      setDisplay(value);
      return;
    }
    // Keep the legacy fallback when mounted without the stylesheet.
    const duration = motionTokenMs('--motion-duration-stat') ?? 700;
    return countValues(value, (sample, complete) => {
      if (complete) settled.current = true;
      setDisplay(sample);
    }, { duration });
  }, [value, reducedMotion]);

  // Fractional values (e.g. 87.5%) keep one decimal, integers none —
  // the settled render matches the raw API value exactly.
  const decimals = Number.isInteger(value) ? 0 : 1;
  return (
    <>
      {formatNum(reducedMotion ? value : display, {
        minimumFractionDigits: decimals,
        maximumFractionDigits: decimals,
      })}
      {suffix}
    </>
  );
}
