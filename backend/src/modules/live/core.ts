/**
 * r323 B2.4 — live sessions core (pure layer).
 *
 * The Jitsi default (public meet.jit.si embed, generated room names —
 * the owner's brief) + the status transition guard + the attendance
 * day-bucket. Pure here so the route layer stays thin and the tests
 * need no DB (the repo's modules/* convention).
 */

/** Rooms are unguessable-enough for a class: the platform prefix +
 * the session id's tail (cuids end in base36 time+random — stable per
 * session, never the full id on the wire). */
export function jitsiRoomNameFor(sessionId: string): string {
  const tail = sessionId.replace(/[^a-zA-Z0-9]/g, '').slice(-12).toLowerCase();
  return `ulara-${tail}`;
}

export function jitsiUrlFor(room: string): string {
  return `https://meet.jit.si/${encodeURIComponent(room)}`;
}

/** The join URL a session gets when the teacher didn't paste one. */
export function defaultJoinUrlFor(sessionId: string): string {
  return jitsiUrlFor(jitsiRoomNameFor(sessionId));
}

export type LiveStatus = 'SCHEDULED' | 'LIVE' | 'ENDED' | 'CANCELLED';

/** The one-way lifecycle: SCHEDULED → LIVE → ENDED, with CANCELLED
 * reachable from the two pre-end states. Terminal states reject. */
const TRANSITIONS: Record<LiveStatus, LiveStatus[]> = {
  SCHEDULED: ['LIVE', 'CANCELLED'],
  LIVE: ['ENDED', 'CANCELLED'],
  ENDED: [],
  CANCELLED: [],
};

export function canTransition(from: LiveStatus, to: LiveStatus): boolean {
  return TRANSITIONS[from]?.includes(to) ?? false;
}

/**
 * The caller's session list: a running session is the one thing that must
 * never be truncated away. The single `take: 100, orderBy scheduledAt desc`
 * query it replaces could drop a LIVE row behind 100 newer scheduled ones,
 * so the route fetches the LIVE bucket unbounded-ish and this merges it
 * FIRST, then the recent non-live rows.
 *
 * The dedupe is race insurance, not decoration: a row whose status flips
 * between the two queries can appear in both buckets, and shipping it
 * twice breaks React keys on the client.
 */
export function mergeLiveFirst<T extends { id: string; status: LiveStatus }>(
  live: T[],
  recent: T[],
): T[] {
  const seen = new Set(live.map((s) => s.id));
  return [
    ...live,
    ...recent.filter((s) => s.status !== 'LIVE' && !seen.has(s.id)),
  ];
}

/** The teacher-facing lifecycle actions (`POST /live/sessions/:id/lifecycle`). */
export type LiveSessionAction = 'START' | 'END' | 'CANCEL';

const ACTION_TARGET: Record<LiveSessionAction, LiveStatus> = {
  START: 'LIVE',
  END: 'ENDED',
  CANCEL: 'CANCELLED',
};

/**
 * action → next-status table, DERIVED from `TRANSITIONS` so the two live
 * state machines (from→to and action→next) can never disagree. An empty
 * row is a terminal status.
 *
 * Single source of truth: this used to live in
 * `http/routes/teacher-profile.routes.ts` as a second, hand-maintained
 * copy — the two routers both registered `/live/sessions`, so the copy
 * that actually served requests was the one WITHOUT the guards. The
 * table now has exactly one home, below the route layer.
 */
const STATUSES: LiveStatus[] = ['SCHEDULED', 'LIVE', 'ENDED', 'CANCELLED'];
const ACTIONS = Object.keys(ACTION_TARGET) as LiveSessionAction[];

export const LIVE_SESSION_TRANSITIONS: Record<
  LiveStatus,
  Partial<Record<LiveSessionAction, LiveStatus>>
> = STATUSES.reduce(
  (table, status) => {
    table[status] = ACTIONS.reduce<Partial<Record<LiveSessionAction, LiveStatus>>>(
      (row, action) => {
        const target = ACTION_TARGET[action];
        if (canTransition(status, target)) row[action] = target;
        return row;
      },
      {},
    );
    return table;
  },
  {} as Record<LiveStatus, Partial<Record<LiveSessionAction, LiveStatus>>>,
);

/** The next status for `action` from `status`, or null when the move is
 * illegal (terminal/backwards). */
export function nextLiveSessionStatus(
  status: LiveStatus,
  action: LiveSessionAction,
): LiveStatus | null {
  return LIVE_SESSION_TRANSITIONS[status]?.[action] ?? null;
}

// Arabic labels for the teacher-facing conflict messages (the UI shows
// server error text verbatim).
const ACTION_LABEL: Record<LiveSessionAction, string> = {
  START: 'بدء',
  END: 'إنهاء',
  CANCEL: 'إلغاء',
};
const STATUS_LABEL: Record<LiveStatus, string> = {
  SCHEDULED: 'مجدولة',
  LIVE: 'مباشرة',
  ENDED: 'منتهية',
  CANCELLED: 'ملغاة',
};

/** The 409 body for an illegal lifecycle move. */
export function liveTransitionConflictMessage(
  status: LiveStatus,
  action: LiveSessionAction,
): string {
  return `لا يمكن ${ACTION_LABEL[action]} جلسة ${STATUS_LABEL[status]}`;
}

/** Arabic message for the illegal transition (the route maps to 409). */
export function transitionError(from: LiveStatus, to: LiveStatus): string {
  const labels: Record<LiveStatus, string> = {
    SCHEDULED: 'مجدولة',
    LIVE: 'جارية',
    ENDED: 'منتهية',
    CANCELLED: 'ملغاة',
  };
  return `لا يمكن الانتقال من حالة «${labels[from]}» إلى «${labels[to]}».`;
}

/** The attendance day-bucket for a join at `at` — a UTC date string
 * (YYYY-MM-DD). The AttendanceSession unique key is (offeringId, date). */
export function attendanceDayBucket(at: Date): string {
  return at.toISOString().slice(0, 10);
}

/** Join window: students may join from 10 minutes before the scheduled
 * start (the early birds get their attendance too) until the session
 * is ENDED. CANCELLED never accepts. */
export function canJoin(
  status: LiveStatus,
  scheduledAt: Date,
  now: Date = new Date(),
): { ok: boolean; reason?: string } {
  if (status === 'CANCELLED') return { ok: false, reason: 'الحصة ملغاة.' };
  if (status === 'ENDED') return { ok: false, reason: 'الحصة انتهت.' };
  const opens = scheduledAt.getTime() - 10 * 60 * 1000;
  if (status === 'SCHEDULED' && now.getTime() < opens) {
    return { ok: false, reason: 'لم يُفتح الانضمام بعد — يفتح قبل البداية بعشر دقائق.' };
  }
  return { ok: true };
}
