import { useEffect, useMemo, useState, type CSSProperties } from 'react';
import { countAr } from '../../lib/format';

/* ═════════════════════════════════════════════════════════════════════
   r421-F1 · خط اليوم — the student's day as a living timeline
   ─────────────────────────────────────────────────────────────────────
   The home's masthead used to hand the learner a grid of small cards.
   This band restores the FIRST question a student asks when the page
   opens: «what does my day look like, and where am I in it?»

   A pure model (buildDayLine) turns today's real schedule slots into:
   • a fitted time window (the day, trimmed to the student's own hours),
   • greedy 2-lane packing so overlapping slots never stack on top,
   • hour ticks and the «now» position,
   • the remaining-class count for the one big numeral.
   The rail is decorative (aria-hidden); the honest, readable copy lives
   in the visually-hidden list below it and in the head line. Reduced
   motion collapses to the static layout through the contract tokens.
   ═════════════════════════════════════════════════════════════════════ */

export interface DaySlot {
  id: string;
  title: string;
  code: string;
  room?: string | null;
  /** HH:MM, Latin digits (the app's own wire shape). */
  start: string;
  end: string;
}

export interface DayBlock {
  slot: DaySlot;
  startMin: number;
  endMin: number;
  lane: number;
  /** Percent offsets inside the fitted window. */
  startPct: number;
  widthPct: number;
  index: number;
}

export interface DayLineModel {
  windowStart: number;
  windowEnd: number;
  blocks: DayBlock[];
  ticks: number[];
  /** Percent position of the now-marker, or null when «now» is outside. */
  nowPct: number | null;
  /** Slots that have not started yet (the big numeral). */
  remaining: number;
  /** The next slot today, if any. */
  next: DaySlot | null;
  /** The slot running right now, if any. */
  current: DaySlot | null;
}

const DAY_MIN = 24 * 60;
const LANES = 2;

export function toMinutes(value: string): number | null {
  const m = /^(\d{1,2}):(\d{2})/.exec(value.trim());
  if (!m) return null;
  const h = Number(m[1]);
  const min = Number(m[2]);
  if (!Number.isFinite(h) || !Number.isFinite(min)) return null;
  if (h < 0 || h > 24 || min < 0 || min > 59) return null;
  return Math.min(DAY_MIN, h * 60 + min);
}

export function clockMinutes(date: Date): number {
  return date.getHours() * 60 + date.getMinutes();
}

export function hhmm(minutes: number): string {
  const m = Math.max(0, Math.min(DAY_MIN, Math.round(minutes)));
  const h = Math.floor(m / 60);
  return `${h}:${String(m % 60).padStart(2, '0')}`;
}

export function buildDayLine(slots: DaySlot[], nowMin: number): DayLineModel {
  const parsed = slots
    .map((slot) => {
      const startMin = toMinutes(slot.start);
      const endMin = toMinutes(slot.end);
      return startMin === null || endMin === null || endMin <= startMin
        ? null
        : { slot, startMin, endMin };
    })
    .filter((v): v is { slot: DaySlot; startMin: number; endMin: number } => v !== null)
    .sort((a, b) => a.startMin - b.startMin || a.endMin - b.endMin);

  let windowStart = 8 * 60;
  let windowEnd = 15 * 60;
  const firstSlot = parsed[0];
  const lastSlot = parsed[parsed.length - 1];
  if (firstSlot && lastSlot) {
    windowStart = Math.max(0, Math.floor(firstSlot.startMin / 60) * 60 - 30);
    windowEnd = Math.min(
      DAY_MIN,
      Math.ceil(lastSlot.endMin / 60) * 60 + 30,
    );
  }
  if (windowEnd - windowStart < 180) windowEnd = Math.min(DAY_MIN, windowStart + 180);
  if (windowEnd - windowStart < 180) windowStart = Math.max(0, windowEnd - 180);

  const span = windowEnd - windowStart;
  const pct = (min: number) => ((min - windowStart) / span) * 100;

  /* Greedy lane packing: a block takes the first free lane; a short
     overlap (two rooms at the same hour) rides the second lane instead
     of hiding one slot behind the other. */
  const laneEnds: number[] = [];
  const blocks: DayBlock[] = parsed.map((p, index) => {
    let lane = laneEnds.findIndex((end) => end <= p.startMin);
    if (lane === -1) {
      lane = laneEnds.length < LANES ? laneEnds.length : laneEnds.indexOf(Math.min(...laneEnds));
    }
    laneEnds[lane] = p.endMin;
    return {
      slot: p.slot,
      startMin: p.startMin,
      endMin: p.endMin,
      lane,
      startPct: pct(p.startMin),
      widthPct: ((p.endMin - p.startMin) / span) * 100,
      index,
    };
  });

  const step = span > 420 ? 120 : 60;
  const ticks: number[] = [];
  for (let t = Math.ceil(windowStart / 60) * 60; t <= windowEnd; t += step) ticks.push(t);

  const nowPct = nowMin >= windowStart && nowMin <= windowEnd ? pct(nowMin) : null;
  const upcoming = parsed.filter((p) => p.startMin > nowMin);
  const remaining = upcoming.length;
  const nextSlot = upcoming[0];
  const next = nextSlot ? nextSlot.slot : null;
  const running = parsed.find((p) => p.startMin <= nowMin && nowMin < p.endMin);

  return {
    windowStart,
    windowEnd,
    blocks,
    ticks,
    nowPct,
    remaining,
    next,
    current: running ? running.slot : null,
  };
}

/* Decorative tint per position — the shape palette, never the amber
   signal (amber belongs to «now» and to the page's single action). */
const TINTS = [
  'var(--w-shape-sky)',
  'var(--w-shape-mint)',
  'var(--w-shape-lilac)',
  'var(--w-shape-peach)',
  'var(--w-shape-sun)',
];

interface DayLineProps {
  name?: string;
  slots: DaySlot[];
  /** True while the timetable query is still in flight. */
  pending?: boolean;
}

export default function DayLine({ name, slots, pending = false }: DayLineProps) {
  const [nowMin, setNowMin] = useState(() => clockMinutes(new Date()));

  useEffect(() => {
    const id = window.setInterval(() => setNowMin(clockMinutes(new Date())), 60_000);
    return () => window.clearInterval(id);
  }, []);

  const model = useMemo(() => buildDayLine(slots, nowMin), [slots, nowMin]);
  const hasSlots = model.blocks.length > 0;

  const title = !hasSlots
    ? 'يوم مفتوح'
    : model.current
      ? `الآن: ${model.current.title}`
      : model.next
        ? `بعد ذلك: ${model.next.title}`
        : 'انتهى دوام اليوم';

  const currentEnd = model.current ? toMinutes(model.current.end) : null;
  const sub = !hasSlots
    ? 'لا محاضرات مجدولة اليوم. نافذة جيدة للمراجعة أو التقدّم في مقرّراتك.'
    : model.current
      ? `تنتهي ${currentEnd !== null ? hhmm(currentEnd) : ''} — ${model.current.room ? `قاعة ${model.current.room}` : model.current.code}`
      : model.next
        ? `${hhmm(toMinutes(model.next.start) ?? 0)} — ${model.next.room ? `قاعة ${model.next.room}` : model.next.code}`
        : 'لا محاضرات أخرى اليوم. نافذة جيدة لمراجعة مقرّراتك.';

  return (
    <section className="dline" aria-labelledby="dline-title" data-pending={pending || undefined}>
      <header className="dline-head">
        <div className="dline-head-text">
          <p className="dline-kicker">خط اليوم</p>
          <h2 id="dline-title" className="dline-title">
            {pending ? 'جارٍ تحميل جدول اليوم…' : title}
          </h2>
          <p className="dline-sub">{name ? `${name} · ${sub}` : sub}</p>
        </div>
        {hasSlots && (
          <p className="dline-beat">
            <span className="dline-beat-num" dir="ltr">
              {model.remaining}
            </span>
            <span className="dline-beat-label">
              {countAr(model.remaining, [
                'محاضرة متبقية',
                'محاضرتان متبقيتان',
                'محاضرات متبقية',
                'محاضرة متبقية',
              ])}
            </span>
            {model.nowPct !== null && (
              <span className="dline-beat-now" dir="ltr">
                الآن · {hhmm(nowMin)}
              </span>
            )}
          </p>
        )}
      </header>

      {pending ? (
        <div className="dline-seat dline-seat--pending" aria-hidden="true">
          <span className="dline-skel" />
        </div>
      ) : hasSlots ? (
        <div className="dline-rail" aria-hidden="true">
          {model.ticks.map((t) => (
            <span key={t} className="dline-tick" style={{ insetInlineStart: `${((t - model.windowStart) / (model.windowEnd - model.windowStart)) * 100}%` }} />
          ))}
          {model.blocks.map((b) => (
            <div
              key={b.slot.id}
              className="dline-block"
              style={{
                insetInlineStart: `${b.startPct}%`,
                inlineSize: `${b.widthPct}%`,
                '--dl-lane': b.lane,
                '--dl-i': b.index,
                '--dl-tint': TINTS[b.index % TINTS.length],
              } as CSSProperties}
            >
              <bdi className="dline-block-title">{b.slot.title}</bdi>
              <bdi className="dline-block-meta" dir="ltr">
                {hhmm(b.startMin)}–{hhmm(b.endMin)}
              </bdi>
            </div>
          ))}
          {model.nowPct !== null && (
            <span className="dline-now" style={{ insetInlineStart: `${model.nowPct}%` }} />
          )}
        </div>
      ) : (
        <div className="dline-seat">
          <span className="dline-seat-rule" aria-hidden="true" />
          <p className="dline-seat-text">لا التزامات اليوم — احجز ساعة لمراجعة واحدة تمرّ فيها بثبات.</p>
        </div>
      )}

      <ol className="dline-sr">
        {slots.map((s) => (
          <li key={s.id}>
            {s.title} — {s.code} — من {s.start} إلى {s.end}
            {s.room ? ` — قاعة ${s.room}` : ''}
          </li>
        ))}
      </ol>
    </section>
  );
}
