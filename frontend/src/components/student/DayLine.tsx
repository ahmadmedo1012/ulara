import { useEffect, useMemo, useState, type CSSProperties } from 'react';
import { countAr } from '../../lib/format';
import { useLifeReveal } from './useLifeReveal';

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

   r424-F1 · round 2 (vs Linear · Apple Fitness · Notion Calendar):
   • a scrub slider over the fitted window — dragging it re-reads the
     rail at ANY minute (the focus block takes the current register,
     earlier blocks rest done, the amber «now» hairline never moves),
     with an Arabic readout line and a «عودة إلى الآن» reset;
   • the day ring: the share of today's class minutes already lived,
     drawn once when the band is SEEN (the r404 ribbon's dashoffset
     grammar on the gentle spring — the inline real offset IS the
     settled state, reduced motion rests there too);
   • block states (done / current / upcoming) by ink, never hue alone;
   • the remaining numeral at the display rung (scale contrast against
     the h3 title, Apple-Fitness style).
   ═════════════════════════════════════════════════════════════════════ */

export interface DaySlot {
  id: string;
  title: string;
  code: string;
  room?: string | null;
  /** HH:MM, Latin digits (the app's own wire shape). */
  start: string;
  end: string;
  /* r425 FS6 — the course page this slot belongs to (the «افتح
   * المحاضرة» target); absent keeps the slot a plain block. */
  to?: string;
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

export type DayBlockState = 'done' | 'current' | 'upcoming';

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
  /** Slots fully ended by «now». */
  finished: number;
  /** Total scheduled class minutes today (real durations, overlaps counted per slot). */
  totalClassMin: number;
  /** Class minutes already lived by «now» (a running slot contributes its elapsed part). */
  elapsedClassMin: number;
  /** elapsedClassMin as a share of totalClassMin (0 when no slots). */
  dayPct: number;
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

/** Minutes left in the running slot at `nowMin` (0 when it is not
 * running) — the quiet «بقي X دقيقة» countdown of the hub's now-line. */
export function minutesLeftInSlot(slot: DaySlot | null, nowMin: number): number {
  if (!slot) return 0;
  const end = toMinutes(slot.end);
  if (end === null) return 0;
  return Math.max(0, end - nowMin);
}

/** The slot's course-page target when it carries one; null otherwise. */
export function slotTarget(slot: DaySlot | null): string | null {
  return slot?.to ?? null;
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

  /* r424-F1 — the day ring's datum: minutes lived over minutes scheduled.
     A running slot contributes its elapsed part; a finished slot all of
     it. Duration-weighted (a 3-hour lab counts more than a 1-hour talk). */
  const totalClassMin = parsed.reduce((sum, p) => sum + (p.endMin - p.startMin), 0);
  const elapsedClassMin = parsed.reduce(
    (sum, p) => sum + Math.max(0, Math.min(p.endMin, nowMin) - p.startMin),
    0,
  );
  const finished = parsed.filter((p) => p.endMin <= nowMin).length;
  const dayPct = totalClassMin > 0 ? Math.round((elapsedClassMin / totalClassMin) * 100) : 0;

  return {
    windowStart,
    windowEnd,
    blocks,
    ticks,
    nowPct,
    remaining,
    next,
    current: running ? running.slot : null,
    finished,
    totalClassMin,
    elapsedClassMin,
    dayPct,
  };
}

/** The block's register at a given minute: ended → done, spanning → current, ahead → upcoming. */
export function blockStateAt(block: DayBlock, atMin: number): DayBlockState {
  if (atMin >= block.endMin) return 'done';
  if (atMin >= block.startMin) return 'current';
  return 'upcoming';
}

export interface DayFocus {
  block: DayBlock;
  state: DayBlockState;
}

/**
 * The slot the scrubber points at: the running slot when the minute is
 * inside one, else the next slot ahead, else (past the last end) the
 * final slot in its done register. Null only when there are no blocks.
 */
export function dayFocusAt(blocks: readonly DayBlock[], atMin: number): DayFocus | null {
  const running = blocks.find((b) => atMin >= b.startMin && atMin < b.endMin);
  if (running) return { block: running, state: 'current' };
  const ahead = blocks.find((b) => b.startMin > atMin);
  if (ahead) return { block: ahead, state: 'upcoming' };
  const last = blocks[blocks.length - 1];
  return last ? { block: last, state: 'done' } : null;
}

/** «قاعة A2» once: fixture wire rooms may already carry the word. */
function roomText(room?: string | null): string {
  if (!room) return '';
  return room.trimStart().startsWith('قاعة') ? room : `قاعة ${room}`;
}

/** The readout line's Arabic copy for a focus (pure — unit-pinned). */
export function dayReadout(focus: DayFocus | null, atMin: number, scrubbing: boolean): string {
  if (!focus) return '';
  const at = hhmm(atMin);
  const { block, state } = focus;
  const where = block.slot.room ? roomText(block.slot.room) : block.slot.code;
  if (!scrubbing) {
    return `المؤشر عند الآن (${at}). اسحب لتصفّح بقية اليوم.`;
  }
  if (state === 'current') {
    return `الساعة ${at} — جارية: ${block.slot.title} · ${where} · تنتهي ${hhmm(block.endMin)}`;
  }
  if (state === 'upcoming') {
    return `الساعة ${at} — التالية: ${block.slot.title} · تبدأ ${hhmm(block.startMin)} · ${where}`;
  }
  return `الساعة ${at} — انتهى دوام اليوم بعد ${block.slot.title}`;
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
  /* r424-F1 — the scrub minute; null = following the live clock. */
  const [scrubMin, setScrubMin] = useState<number | null>(null);
  /* The ring draws when the band is SEEN (the r404 ribbon gate). */
  const revealRef = useLifeReveal<HTMLElement>();

  useEffect(() => {
    const id = window.setInterval(() => setNowMin(clockMinutes(new Date())), 60_000);
    return () => window.clearInterval(id);
  }, []);

  const model = useMemo(() => buildDayLine(slots, nowMin), [slots, nowMin]);
  const hasSlots = model.blocks.length > 0;

  /* The displayed minute: the scrub position while scrubbing (clamped to
     the fitted window), the live clock otherwise. Block registers follow
     the displayed minute; the amber hairline and the ring stay on now. */
  const focusMinRaw = scrubMin ?? nowMin;
  const focusMin = Math.min(model.windowEnd, Math.max(model.windowStart, focusMinRaw));
  const scrubbing = scrubMin !== null && focusMin !== nowMin;
  const focus = useMemo(
    () => dayFocusAt(model.blocks, focusMin),
    [model.blocks, focusMin],
  );
  const readout = dayReadout(focus, focusMin, scrubbing);
  const scrubPct = hasSlots
    ? ((focusMin - model.windowStart) / (model.windowEnd - model.windowStart)) * 100
    : 0;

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
      ? `تنتهي ${currentEnd !== null ? hhmm(currentEnd) : ''} — ${model.current.room ? roomText(model.current.room) : model.current.code}`
      : model.next
        ? `${hhmm(toMinutes(model.next.start) ?? 0)} — ${model.next.room ? roomText(model.next.room) : model.next.code}`
        : 'لا محاضرات أخرى اليوم. نافذة جيدة لمراجعة مقرّراتك.';

  return (
    <section
      className="dline"
      aria-labelledby="dline-title"
      data-pending={pending || undefined}
      data-scrubbing={scrubbing || undefined}
      ref={revealRef}
    >
      <header className="dline-head">
        <div className="dline-head-text">
          <p className="dline-kicker">خط اليوم</p>
          <h2 id="dline-title" className="dline-title">
            {pending ? 'جارٍ تحميل جدول اليوم…' : title}
          </h2>
          <p className="dline-sub">
            {name ? `${name} · ${sub}` : sub}
            {model.current && minutesLeftInSlot(model.current, nowMin) > 0 && (
              <>
                {' · بقيت '}
                {countAr(minutesLeftInSlot(model.current, nowMin), ['دقيقة واحدة', 'دقيقتان', 'دقائق', 'دقيقة'])}
              </>
            )}
          </p>
          {slotTarget(model.current ?? model.next) && (
            <p className="dline-open">
              <a className="btn accent sm" href={slotTarget(model.current ?? model.next) ?? undefined}>
                {model.current ? 'افتح المحاضرة الجارية' : 'افتح المحاضرة التالية'}
              </a>
            </p>
          )}
        </div>
        {hasSlots && (
          <div className="dline-beat">
            {/* r424-F1 — the day ring: lived class minutes over scheduled,
                drawn on the gentle spring when seen (dashoffset from the
                full track to the real offset; RM rests at the real value). */}
            <div
              className="dline-ring"
              role="img"
              aria-label={`مضى ${model.dayPct}٪ من وقت محاضرات اليوم`}
            >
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
                    strokeDashoffset: 100 - model.dayPct,
                  }}
                />
              </svg>
              <span className="dline-ring-num" dir="ltr">
                {model.dayPct}
                <span className="dline-ring-unit">٪</span>
              </span>
            </div>
            <p className="dline-beat-text">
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
          </div>
        )}
      </header>

      {pending ? (
        <div className="dline-seat dline-seat--pending" aria-hidden="true">
          <span className="dline-skel" />
          <span className="dline-skel-line" />
          <span className="dline-skel-slider" />
        </div>
      ) : hasSlots ? (
        <>
          <div className="dline-rail" aria-hidden="true">
            {model.ticks.map((t) => (
              <span key={t} className="dline-tick" style={{ insetInlineStart: `${((t - model.windowStart) / (model.windowEnd - model.windowStart)) * 100}%` }} />
            ))}
            {model.nowPct !== null && (
              <span className="dline-elapsed" style={{ insetInlineStart: 0, inlineSize: `${model.nowPct}%` }} />
            )}
            {model.blocks.map((b) => (
              <div
                key={b.slot.id}
                className="dline-block"
                data-state={blockStateAt(b, focusMin)}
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

          {/* r424-F1 — the scrubber: a native range (keyboard + AT free,
              44px touch floor) over the fitted window. Its thumb at the
              displayed minute; the readout names what lives there. */}
          <div className="dline-scrub">
            <p className="dline-readout" aria-live="polite">
              <bdi>{readout}</bdi>
            </p>
            {scrubbing && (
              <button
                type="button"
                className="btn ghost sm dline-now-btn"
                onClick={() => setScrubMin(null)}
              >
                عودة إلى الآن
              </button>
            )}
          </div>
          <input
            type="range"
            className="dline-range"
            min={model.windowStart}
            max={model.windowEnd}
            step={5}
            value={focusMin}
            onChange={(e) => setScrubMin(Number(e.currentTarget.value))}
            aria-label="تصفّح خط اليوم"
            aria-valuetext={readout}
            style={{ '--dl-scrub-pct': `${scrubPct}%` } as CSSProperties}
          />
        </>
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
            {s.room ? ` — ${roomText(s.room)}` : ''}
          </li>
        ))}
      </ol>
    </section>
  );
}
