/**
 * RulerGauge — R319 §B2 · the semester progress indicator.
 *
 * «مؤشرات» — the owner's missing-indicators verdict. The dashboard used
 * to print the semester as prose only («45% من الفصل مضى»); R319 seats
 * it as the sheet's FIRST section: a horizontal drafting ruler —
 *
 *      W07/16
 *      ▼
 *      |.|.|.|.|.|.|.|.|.|.|.|.|.|.|.|
 *      ████████████████████░░░░░░░░░░  45%
 *
 * — one hairline tick per WEEK (taller every 4th), the orange fill up
 * to the term's progress, a mono `W07/16` label at the fill head (the
 * week index computed from the term's own start/end dates —
 * `d.term.startsAt`/`endsAt`, Latin digits per the platform's ONE
 * numeral convention), and the API's percentage as quiet mono meta
 * beside the ruler (kept — it replaces the old prose line).
 *
 * The week math is exported pure (`semesterWeeks`) so the unit pins
 * hold the arithmetic without rendering. Honest edges: a now before the
 * term start clamps to W01, past the end to the last week, a degenerate
 * term (end ≤ start / unparseable) degrades to a single-week ruler
 * rather than NaN.
 */
import { useTenantWords } from '../../hooks/useTenantWords';
import { useEffect, useRef } from 'react';
import { formatPctValue } from '../../utils/numbers';
import { revealOnce } from '../../lib/life/life';

const DAY_MS = 86_400_000;

/* r443 — the term's start/end are UTC instants (Prisma TIMESTAMP and
   the backend's AUDIENCE_TZ only governs display); the week index is
   a COUNT of days between those instants and `now`, so it must not be
   re-tilted by the device zone. dayFloor therefore floors the UTC day
   (setUTCHours), not the device day — the difference only matters on a
   device outside Libya, but it changes the week number by ±1 near
   midnight. */
function dayFloor(d: Date): number {
  const x = new Date(d);
  x.setUTCHours(0, 0, 0, 0);
  return x.getTime();
}

interface SemesterWeeks {
  /** 1-based current week index, clamped into [1, totalWeeks]. */
  week: number;
  /** Whole weeks the term spans (≥1). */
  totalWeeks: number;
}

export function semesterWeeks(
  startsAt: string,
  endsAt: string,
  now: Date = new Date(),
): SemesterWeeks {
  const start = Date.parse(startsAt);
  const end = Date.parse(endsAt);
  if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start) {
    return { week: 1, totalWeeks: 1 };
  }
  const totalDays = Math.round((dayFloor(new Date(end)) - dayFloor(new Date(start))) / DAY_MS);
  const totalWeeks = Math.max(1, Math.ceil(totalDays / 7));
  const daysIn = Math.round((dayFloor(now) - dayFloor(new Date(start))) / DAY_MS);
  const week = Math.min(totalWeeks, Math.max(1, Math.floor(daysIn / 7) + 1));
  return { week, totalWeeks };
}

export function RulerGauge({
  startsAt,
  endsAt,
  progressPct,
  now = new Date(),
  ariaLabel,
}: {
  startsAt: string;
  endsAt: string;
  /** The API's term progressPct — drives the fill + the quiet meta. */
  progressPct: number;
  now?: Date;
  ariaLabel?: string;
}) {
  const words = useTenantWords({ passive: true });
  const { week, totalWeeks } = semesterWeeks(startsAt, endsAt, now);
  /* LIFE v1 — the fill draws to its REAL value once, when the ruler is
   * seen (lib/life revealOnce — the keyframe only supplies the empty
   * start; the end is the element's own computed fill, so a pending or
   * poisoned payload can never invent a sweep). The week head arrives
   * after the fill settles (CSS in the LIFE v1 layer). Reduced motion:
   * the contract tokens collapse the animation to 1ms. */
  const rootRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = rootRef.current;
    if (!el) return;
    return revealOnce([el], () => el.classList.add('life-draw-run'));
  }, []);
  const pct = Number.isFinite(progressPct)
    ? Math.min(100, Math.max(0, progressPct))
    : 0;
  const head = `أسبوع ${week}/${totalWeeks}`;
  const spoken = `أسبوع ${week} من ${totalWeeks}`;
  return (
    <div
      className="r319s-ruler"
      ref={rootRef}
      role="meter"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(pct)}
      aria-valuetext={`${spoken} · ${Math.round(pct)}%`}
      aria-label={ariaLabel ?? (words.provider ? 'تقدّم الدفعة' : 'تقدّم الفصل الدراسي')}
    >
      <div className="r319s-ruler-track">
        <div className="r319s-ruler-ticks" aria-hidden="true">
          {Array.from({ length: totalWeeks }, (_, i) => (
            <span
              key={i}
              className={i % 4 === 0 ? 'r319s-ruler-tick r319s-ruler-tick--major' : 'r319s-ruler-tick'}
              style={totalWeeks > 1 ? { insetInlineStart: `${(i / (totalWeeks - 1)) * 100}%` } : undefined}
            />
          ))}
        </div>
        <div className="r319s-ruler-fill" style={{ ['--fill-scale' as string]: `${pct / 100}` }} />
        {/* r348 fix: no dir="ltr" on the ABSOLUTE head — logical insets
            resolve against the element's OWN writing mode, and the
            dir="ltr" flipped this head's mapping to the physical LEFT
            while the fill/ticks run RTL (origin at the inline-start
            right edge): the head seated mirrored off the fill's end.
            Inheriting the sheet's RTL seats its inline-START (right)
            edge at pct% from the right — ON the fill end — and the
            clamp's 52px reservation keeps the label inside at high pct
            (it grows leftward into the filled zone). «W11/19» is
            L-strong + neutral digits: one LTR run, bidi order intact
            without the isolation. */}
        <span
          className="r319s-ruler-head"
          style={{ insetInlineStart: `clamp(0px, ${pct}%, calc(100% - 88px))` }}
        >
          {head}
        </span>
      </div>
      <span className="r319s-ruler-meta">
        <bdi className="r319s-mono r319s-ruler-pct" dir="ltr">{formatPctValue(pct, 0)}</bdi>
        {/* r351 A2 (Q3): the % + the W nn/nn mono head carry the whole
            reading; the prose caption retired. */}
      </span>
    </div>
  );
}
