import { useEffect, useRef, useState } from 'react';
import { useReducedMotion } from './useReducedMotion';
import { formatNum } from '../../utils/numbers';

/**
 * Read a --motion-duration-* token as milliseconds. Returns 0 when the
 * token is missing/unparsable so callers can fall back explicitly.
 */
function motionTokenMs(token: string): number {
  if (typeof document === 'undefined') return 0;
  const raw = getComputedStyle(document.documentElement).getPropertyValue(token).trim();
  if (!raw.endsWith('ms')) return 0;
  const ms = parseFloat(raw);
  return Number.isFinite(ms) ? ms : 0;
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
 * already import their reduced-motion gate from this barrel. The
 * implementation is the verbatim twin: same contract, same easing.
 * (CourseDetailPage's useCountUp stays local by design — it counts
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

  useEffect(() => {
    if (settled.current || reducedMotion || !Number.isFinite(value)) {
      setDisplay(value);
      if (!reducedMotion) settled.current = true;
      return;
    }
    // Mirrors --motion-duration-stat (700ms); 0 only when the token is
    // unreadable, in which case the division below settles on frame one.
    const duration = motionTokenMs('--motion-duration-stat') || 700;
    let raf = 0;
    let start = 0;
    const tick = (t: number) => {
      if (!start) start = t;
      const p = Math.min((t - start) / duration, 1);
      const eased = 1 - Math.pow(1 - p, 4); // exponential ease-out
      setDisplay(value * eased);
      if (p < 1) raf = requestAnimationFrame(tick);
      else settled.current = true;
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value, reducedMotion]);

  // Fractional values (e.g. 87.5%) keep one decimal, integers none —
  // the settled render matches the raw API value exactly.
  const decimals = Number.isInteger(value) ? 0 : 1;
  return (
    <>
      {formatNum(display, {
        minimumFractionDigits: decimals,
        maximumFractionDigits: decimals,
      })}
      {suffix}
    </>
  );
}
