/**
 * r323 B2.4 — live sessions core (pure layer) — the contract tests.
 */
import { describe, expect, it } from 'vitest';
import {
  attendanceDayBucket,
  canJoin,
  canTransition,
  defaultJoinUrlFor,
  jitsiRoomNameFor,
  jitsiUrlFor,
  transitionError,
} from '../../src/modules/live/core.js';

describe('live/core — the Jitsi default', () => {
  it('derives a stable, prefixed, sanitized room name from the session id', () => {
    const id = 'clxabc123def456ghi';
    expect(jitsiRoomNameFor(id)).toMatch(/^ulara-[a-z0-9]{1,12}$/);
    expect(jitsiRoomNameFor(id)).toBe(jitsiRoomNameFor(id));
    expect(jitsiRoomNameFor('clx!!weird__id!!')).not.toMatch(/[^a-z0-9-]/);
  });

  it('encodes the room into a meet.jit.si URL (idempotent, safe chars only)', () => {
    expect(jitsiUrlFor('ulara-abc123')).toBe('https://meet.jit.si/ulara-abc123');
    expect(jitsiUrlFor('a b')).toBe('https://meet.jit.si/a%20b');
    expect(defaultJoinUrlFor('clxabc123def456ghi')).toContain('https://meet.jit.si/ulara-');
  });
});

describe('live/core — the lifecycle guard', () => {
  it('allows SCHEDULED → LIVE/CANCELLED and LIVE → ENDED/CANCELLED only', () => {
    expect(canTransition('SCHEDULED', 'LIVE')).toBe(true);
    expect(canTransition('SCHEDULED', 'CANCELLED')).toBe(true);
    expect(canTransition('LIVE', 'ENDED')).toBe(true);
    expect(canTransition('LIVE', 'CANCELLED')).toBe(true);
    expect(canTransition('SCHEDULED', 'ENDED')).toBe(false);
    expect(canTransition('ENDED', 'LIVE')).toBe(false);
    expect(canTransition('CANCELLED', 'LIVE')).toBe(false);
    expect(canTransition('ENDED', 'CANCELLED')).toBe(false);
  });

  it('writes the Arabic transition error naming both states', () => {
    expect(transitionError('ENDED', 'LIVE')).toContain('منتهية');
    expect(transitionError('ENDED', 'LIVE')).toContain('جارية');
  });
});

describe('live/core — the join window + attendance bucket', () => {
  const scheduled = new Date('2026-11-01T10:00:00.000Z');

  it('opens 10 minutes before the scheduled start (early bird joins)', () => {
    expect(canJoin('SCHEDULED', scheduled, new Date('2026-11-01T09:49:00.000Z')).ok).toBe(false);
    expect(canJoin('SCHEDULED', scheduled, new Date('2026-11-01T09:50:00.000Z')).ok).toBe(true);
    expect(canJoin('SCHEDULED', scheduled, new Date('2026-11-01T09:50:00.000Z')).reason).toBeUndefined();
  });

  it('LIVE always joins; ENDED/CANCELLED never do — with Arabic reasons', () => {
    expect(canJoin('LIVE', scheduled, new Date('2026-11-01T10:30:00.000Z')).ok).toBe(true);
    const ended = canJoin('ENDED', scheduled);
    expect(ended.ok).toBe(false);
    expect(ended.reason).toContain('انتهت');
    const cancelled = canJoin('CANCELLED', scheduled);
    expect(cancelled.ok).toBe(false);
    expect(cancelled.reason).toContain('ملغاة');
  });

  it('buckets attendance by the UTC calendar day (the 15-h P1-1 convention)', () => {
    expect(attendanceDayBucket(new Date('2026-11-01T21:30:00.000Z'))).toBe('2026-11-01');
    expect(attendanceDayBucket(new Date('2026-11-01T00:00:00.000Z'))).toBe('2026-11-01');
  });
});

/**
 * r389 — the action→next table must never drift from the from→to guard.
 * Both live state machines are exported (the route uses the action one,
 * the join/lifecycle tests use the pair one), so a hand edit to one row
 * must fail here instead of shipping an inconsistency.
 */
import { LIVE_SESSION_TRANSITIONS, liveTransitionConflictMessage, mergeLiveFirst, nextLiveSessionStatus } from '../../src/modules/live/core.js';

describe('live/core — the two state machines agree', () => {
  const STATUSES = ['SCHEDULED', 'LIVE', 'ENDED', 'CANCELLED'] as const;
  const ACTIONS = ['START', 'END', 'CANCEL'] as const;
  const TARGET = { START: 'LIVE', END: 'ENDED', CANCEL: 'CANCELLED' } as const;

  it('nextLiveSessionStatus mirrors canTransition for the full 4×3 matrix', () => {
    for (const status of STATUSES) {
      for (const action of ACTIONS) {
        const allowed = canTransition(status, TARGET[action]);
        expect(nextLiveSessionStatus(status, action), `${status}:${action}`).toBe(
          allowed ? TARGET[action] : null,
        );
      }
    }
  });

  it('keeps the terminal rows empty and every legal row exactly one target', () => {
    expect(LIVE_SESSION_TRANSITIONS.ENDED).toEqual({});
    expect(LIVE_SESSION_TRANSITIONS.CANCELLED).toEqual({});
    expect(LIVE_SESSION_TRANSITIONS.SCHEDULED).toEqual({ START: 'LIVE', CANCEL: 'CANCELLED' });
    expect(LIVE_SESSION_TRANSITIONS.LIVE).toEqual({ END: 'ENDED', CANCEL: 'CANCELLED' });
  });

  it('states the Arabic 409 message with the action and status labels', () => {
    expect(liveTransitionConflictMessage('SCHEDULED', 'END')).toBe('لا يمكن إنهاء جلسة مجدولة');
    expect(liveTransitionConflictMessage('ENDED', 'START')).toBe('لا يمكن بدء جلسة منتهية');
  });
});

describe('live/core — mergeLiveFirst (a running session is never truncated away)', () => {
  const s = (id: string, status: 'SCHEDULED' | 'LIVE' | 'ENDED' | 'CANCELLED') => ({ id, status });

  it('puts LIVE first, then the recency window', () => {
    const merged = mergeLiveFirst([s('live-1', 'LIVE')], [s('new', 'SCHEDULED'), s('old', 'ENDED')]);
    expect(merged.map((x) => x.id)).toEqual(['live-1', 'new', 'old']);
  });

  it('drops a non-live row that raced into the live bucket (no duplicate keys)', () => {
    // A session that ENDED between the two queries: status is now ENDED but
    // the live bucket already fetched it.
    const merged = mergeLiveFirst([s('x', 'SCHEDULED')], [s('x', 'SCHEDULED'), s('y', 'SCHEDULED')]);
    expect(merged.map((r) => r.id)).toEqual(['x', 'y']);
  });

  it('is a no-op shape when nothing is live', () => {
    const recent = [s('a', 'SCHEDULED'), s('b', 'CANCELLED')];
    expect(mergeLiveFirst([], recent).map((r) => r.id)).toEqual(['a', 'b']);
  });
});
