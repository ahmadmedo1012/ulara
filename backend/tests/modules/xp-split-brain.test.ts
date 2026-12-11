/**
 * XP split-brain fix (r416 backend integration request #1) — the
 * single points writer (`awardPoints`) now syncs the denormalized
 * `StudentProfile.totalXp` column in the SAME transaction as the
 * PointsLedger row. Before the fix, live points landed only in the
 * ledger (`/training/me` grew) while every column reader (dashboard
 * KPI, leaderboard ordering, colleges aggregates) stayed frozen at
 * its seed stamp.
 *
 * DB-free: a fake transaction client records both writes. The pair
 * must ride together — a ledger row without the column increment (or
 * vice versa) is exactly the defect being pinned against.
 */
import { describe, expect, it, vi } from 'vitest';
import type { Prisma } from '@prisma/client';
import { awardPoints } from '../../src/http/routes/training.routes';

function fakeTx() {
  const ledgerCreate = vi.fn(async () => ({}));
  const profileUpdateMany = vi.fn(async () => ({ count: 1 }));
  const tx = {
    pointsLedger: { create: ledgerCreate },
    studentProfile: { updateMany: profileUpdateMany },
  } as unknown as Prisma.TransactionClient;
  return { tx, ledgerCreate, profileUpdateMany };
}

describe('awardPoints (ledger + totalXp column, one transaction)', () => {
  it('writes the ledger row AND increments StudentProfile.totalXp', async () => {
    const { tx, ledgerCreate, profileUpdateMany } = fakeTx();
    await awardPoints(tx, 'user-1', 50, 'lesson_completed', 'TrainingLesson', 'lesson-9');

    expect(ledgerCreate).toHaveBeenCalledTimes(1);
    expect(ledgerCreate).toHaveBeenCalledWith({
      data: { userId: 'user-1', points: 50, reason: 'lesson_completed', refType: 'TrainingLesson', refId: 'lesson-9' },
    });
    expect(profileUpdateMany).toHaveBeenCalledTimes(1);
    expect(profileUpdateMany).toHaveBeenCalledWith({
      where: { userId: 'user-1' },
      data: { totalXp: { increment: 50 } },
    });
  });

  it('defaults refType/refId to null like the ledger contract requires', async () => {
    const { tx, ledgerCreate } = fakeTx();
    await awardPoints(tx, 'user-2', 10, 'track_completed');
    expect(ledgerCreate).toHaveBeenCalledWith({
      data: { userId: 'user-2', points: 10, reason: 'track_completed', refType: null, refId: null },
    });
  });
});
