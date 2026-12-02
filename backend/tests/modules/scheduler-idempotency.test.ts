/**
 * r388 — expired IdempotencyRecord retention.
 *
 * `idempotencyMiddleware` writes one row per (user, route, key) for 24h;
 * before this sweep nothing ever deleted them, so the table grew without
 * bound. The daily tick now prunes expired rows in bounded batches.
 *
 * DB-free: hand-rolled fake tables for the pure prune, plus the mocked
 * db/logger modules for the scheduler tick (scheduler-retention.test.ts
 * pattern).
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../src/db.js', () => ({
  prisma: {
    loginEvent: { findMany: vi.fn(), deleteMany: vi.fn() },
    idempotencyRecord: { findMany: vi.fn(), deleteMany: vi.fn() },
  },
}));
vi.mock('../../src/logger.js', () => ({
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
}));

import {
  IDEMPOTENCY_PRUNE_BATCH_SIZE,
  IDEMPOTENCY_PRUNE_MAX_BATCHES,
  pruneIdempotencyRecords,
  startScheduler,
  stopScheduler,
} from '../../src/scheduler';
import { prisma } from '../../src/db.js';

/** In-memory table honouring the prune's exact query shape. */
class FakeIdempotencyTable {
  rows: Array<{ id: string; expiresAt: Date }> = [];
  deleteCalls = 0;

  readonly idempotencyRecord = {
    findMany: async (args: {
      where: { expiresAt: { lt: Date } };
      select: { id: true };
      take: number;
    }): Promise<Array<{ id: string }>> =>
      this.rows
        .filter((r) => r.expiresAt < args.where.expiresAt.lt)
        .slice(0, args.take)
        .map((r) => ({ id: r.id })),
    deleteMany: async (args: { where: { id: { in: string[] } } }): Promise<{ count: number }> => {
      this.deleteCalls += 1;
      const ids = new Set(args.where.id.in);
      const before = this.rows.length;
      this.rows = this.rows.filter((r) => !ids.has(r.id));
      return { count: before - this.rows.length };
    },
  };
}

describe('pruneIdempotencyRecords', () => {
  it('deletes strictly expired rows and keeps the live ones', async () => {
    const now = new Date('2026-12-01T00:00:00.000Z');
    const table = new FakeIdempotencyTable();
    table.rows = [
      { id: 'expired', expiresAt: new Date(now.getTime() - 1) },
      // Exactly at `now` — kept (strict <).
      { id: 'edge', expiresAt: now },
      { id: 'live', expiresAt: new Date(now.getTime() + 3_600_000) },
    ];

    const result = await pruneIdempotencyRecords(table, now);

    expect(result).toMatchObject({ cutoff: now, deleted: 1, batches: 1, capped: false });
    expect(table.rows.map((r) => r.id)).toEqual(['edge', 'live']);
  });

  it('performs no delete when nothing has expired', async () => {
    const table = new FakeIdempotencyTable();
    table.rows = [{ id: 'live', expiresAt: new Date(Date.now() + 60_000) }];

    const result = await pruneIdempotencyRecords(table);

    expect(result).toMatchObject({ deleted: 0, batches: 0, capped: false });
    expect(table.deleteCalls).toBe(0);
  });

  it('drains a backlog larger than one batch', async () => {
    const table = new FakeIdempotencyTable();
    const total = IDEMPOTENCY_PRUNE_BATCH_SIZE * 2 + 3;
    table.rows = Array.from({ length: total }, (_, i) => ({
      id: `old-${i}`,
      expiresAt: new Date('2025-01-01T00:00:00.000Z'),
    }));

    const result = await pruneIdempotencyRecords(table, new Date('2026-01-01T00:00:00.000Z'));

    expect(result.batches).toBe(3);
    expect(result.deleted).toBe(total);
    expect(result.capped).toBe(false);
    expect(table.rows).toHaveLength(0);
  });

  it('stops at the batch cap when the backlog exceeds the daily budget', async () => {
    const page = Array.from({ length: IDEMPOTENCY_PRUNE_BATCH_SIZE }, (_, i) => ({ id: `old-${i}` }));
    const client = {
      idempotencyRecord: {
        findMany: async (): Promise<Array<{ id: string }>> => [...page],
        deleteMany: async (): Promise<{ count: number }> => ({ count: IDEMPOTENCY_PRUNE_BATCH_SIZE }),
      },
    };

    const result = await pruneIdempotencyRecords(client);

    expect(result.batches).toBe(IDEMPOTENCY_PRUNE_MAX_BATCHES);
    expect(result.deleted).toBe(IDEMPOTENCY_PRUNE_MAX_BATCHES * IDEMPOTENCY_PRUNE_BATCH_SIZE);
    expect(result.capped).toBe(true);
  });

  it('propagates client failures (the scheduler call site owns the never-throw contract)', async () => {
    const client = {
      idempotencyRecord: {
        findMany: async (): Promise<Array<{ id: string }>> => {
          throw new Error('connection reset');
        },
        deleteMany: async (): Promise<{ count: number }> => ({ count: 0 }),
      },
    };

    await expect(pruneIdempotencyRecords(client)).rejects.toThrow('connection reset');
  });
});

describe('scheduler — the daily tick prunes idempotency rows', () => {
  const idemFindMany = vi.mocked(prisma.idempotencyRecord.findMany);

  beforeEach(() => {
    vi.clearAllMocks();
    vi.useFakeTimers();
    vi.mocked(prisma.loginEvent.findMany).mockResolvedValue([]);
    idemFindMany.mockResolvedValue([]);
  });

  afterEach(() => {
    stopScheduler();
    vi.useRealTimers();
  });

  it('runs the prune once per 24h alongside the retention sweep', async () => {
    startScheduler();
    // Boot delay is 5s; the idempotency prune rides the DAILY tick only.
    await vi.advanceTimersByTimeAsync(5_000);
    expect(idemFindMany).not.toHaveBeenCalled();

    await vi.advanceTimersByTimeAsync(24 * 60 * 60 * 1000);
    expect(idemFindMany).toHaveBeenCalledTimes(1);
  });
});
