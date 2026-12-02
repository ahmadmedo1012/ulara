/**
 * r388 — auth artifact retention.
 *
 * PasswordResetToken, EmailVerifyToken and revoked UserSession rows only
 * ever grew before this sweep. The daily tick now deletes expired tokens
 * and sessions revoked more than 30 days ago; live sessions are never
 * touched. DB-free: hand-rolled fake clients for the pure function and
 * the mocked db/logger modules for the timer tick.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../src/db.js', () => ({
  prisma: {
    loginEvent: { findMany: vi.fn(), deleteMany: vi.fn() },
    idempotencyRecord: { findMany: vi.fn(), deleteMany: vi.fn() },
    passwordResetToken: { deleteMany: vi.fn() },
    emailVerifyToken: { deleteMany: vi.fn() },
    userSession: { deleteMany: vi.fn() },
  },
}));
vi.mock('../../src/logger.js', () => ({
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
}));

import {
  pruneAuthArtifacts,
  REVOKED_SESSION_RETENTION_DAYS,
  startScheduler,
  stopScheduler,
} from '../../src/scheduler';
import { prisma } from '../../src/db.js';

const ONE_DAY_MS = 24 * 60 * 60 * 1000;

/** Records the exact predicate of each delete and returns scripted counts. */
function fakeClient(counts: { reset?: number; verify?: number; sessions?: number } = {}) {
  const calls: Array<{ table: string; where: unknown }> = [];
  const table = (name: string, count: number) => ({
    deleteMany: async (args: { where: unknown }) => {
      calls.push({ table: name, where: args.where });
      return { count };
    },
  });
  return {
    calls,
    client: {
      passwordResetToken: table('passwordResetToken', counts.reset ?? 0),
      emailVerifyToken: table('emailVerifyToken', counts.verify ?? 0),
      userSession: table('userSession', counts.sessions ?? 0),
    },
  };
}

describe('pruneAuthArtifacts', () => {
  it('deletes expired tokens (strict <) and sessions revoked before the 30-day cutoff', async () => {
    const now = new Date('2026-12-02T00:00:00.000Z');
    const { client, calls } = fakeClient({ reset: 2, verify: 1, sessions: 4 });

    const result = await pruneAuthArtifacts(client, now);

    expect(result).toEqual({
      cutoff: now,
      revokedCutoff: new Date(now.getTime() - REVOKED_SESSION_RETENTION_DAYS * ONE_DAY_MS),
      resetTokensDeleted: 2,
      verifyTokensDeleted: 1,
      revokedSessionsDeleted: 4,
    });
    expect(calls).toEqual([
      { table: 'passwordResetToken', where: { expiresAt: { lt: now } } },
      { table: 'emailVerifyToken', where: { expiresAt: { lt: now } } },
      {
        table: 'userSession',
        where: { revokedAt: { lt: new Date(now.getTime() - REVOKED_SESSION_RETENTION_DAYS * ONE_DAY_MS) } },
      },
    ]);
  });

  it('keeps a 30-day investigation window for revoked sessions', () => {
    expect(REVOKED_SESSION_RETENTION_DAYS).toBe(30);
  });

  it('propagates client failures (the scheduler call site owns the never-throw contract)', async () => {
    const client = {
      passwordResetToken: {
        deleteMany: async (): Promise<{ count: number }> => {
          throw new Error('connection reset');
        },
      },
      emailVerifyToken: { deleteMany: async (): Promise<{ count: number }> => ({ count: 0 }) },
      userSession: { deleteMany: async (): Promise<{ count: number }> => ({ count: 0 }) },
    };

    await expect(pruneAuthArtifacts(client)).rejects.toThrow('connection reset');
  });
});

describe('scheduler — the daily tick prunes auth artifacts', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.useFakeTimers();
    vi.mocked(prisma.loginEvent.findMany).mockResolvedValue([]);
    vi.mocked(prisma.idempotencyRecord.findMany).mockResolvedValue([]);
    vi.mocked(prisma.passwordResetToken.deleteMany).mockResolvedValue({ count: 0 });
    vi.mocked(prisma.emailVerifyToken.deleteMany).mockResolvedValue({ count: 0 });
    vi.mocked(prisma.userSession.deleteMany).mockResolvedValue({ count: 0 });
  });

  afterEach(() => {
    stopScheduler();
    vi.useRealTimers();
  });

  it('runs the three deletes once per 24h (never on the 5s boot tick)', async () => {
    startScheduler();
    await vi.advanceTimersByTimeAsync(5_000);
    expect(prisma.passwordResetToken.deleteMany).not.toHaveBeenCalled();

    await vi.advanceTimersByTimeAsync(ONE_DAY_MS);
    expect(prisma.passwordResetToken.deleteMany).toHaveBeenCalledTimes(1);
    expect(prisma.emailVerifyToken.deleteMany).toHaveBeenCalledTimes(1);
    expect(prisma.userSession.deleteMany).toHaveBeenCalledTimes(1);
  });
});
