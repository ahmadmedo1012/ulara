/**
 * Backend unit test — r431-F5 batched grading writes.
 *
 * Both exam grading paths used to write one `examAnswer.update()` per
 * answer inside the grading transaction: a 50-question auto-graded exam
 * meant 50 serial round-trips while the attempt row was locked, so submit
 * latency grew with the question count.
 *
 * `writeGradedAnswers` collapses the write set into one `updateMany` per
 * distinct (isCorrect, awardedPoints) pair. These tests pin the contract:
 * same columns, same values, every answer written, and the statement
 * count bounded by the number of DISTINCT grade pairs (not the number of
 * answers). DB-free — a fake transaction client records the calls.
 */
import { describe, expect, it, vi } from 'vitest';
import type { Prisma } from '@prisma/client';
import { writeGradedAnswers } from '../../src/http/routes/exams.routes.js';

interface UpdateManyArgs {
  where: { id: { in: string[] } };
  data: { isCorrect: boolean | null; awardedPoints: number };
}

function fakeTx() {
  const calls: UpdateManyArgs[] = [];
  const tx = {
    examAnswer: {
      updateMany: vi.fn(async (args: UpdateManyArgs) => {
        calls.push(args);
        return { count: args.where.id.in.length };
      }),
    },
  };
  return { tx: tx as unknown as Prisma.TransactionClient, calls };
}

describe('writeGradedAnswers (r431-F5 — batched verdict writes)', () => {
  it('writes every answer with its own verdict values', async () => {
    const { tx, calls } = fakeTx();
    await writeGradedAnswers(tx, [
      { id: 'a1', isCorrect: true, awardedPoints: 2 },
      { id: 'a2', isCorrect: false, awardedPoints: 0 },
    ]);

    const written = calls.flatMap((c) => c.where.id.in.map((id) => ({ id, ...c.data })));
    expect(written).toEqual([
      { id: 'a1', isCorrect: true, awardedPoints: 2 },
      { id: 'a2', isCorrect: false, awardedPoints: 0 },
    ]);
  });

  it('collapses answers that share a verdict into ONE statement', async () => {
    const { tx, calls } = fakeTx();
    const rows = Array.from({ length: 50 }, (_, i) => ({
      id: `a${i}`,
      // 25 right (2 points), 25 wrong (0 points) — a classic MCQ paper.
      isCorrect: i % 2 === 0,
      awardedPoints: i % 2 === 0 ? 2 : 0,
    }));

    await writeGradedAnswers(tx, rows);

    expect(calls).toHaveLength(2);
    expect(calls.map((c) => c.where.id.in.length).sort((a, b) => a - b)).toEqual([25, 25]);
    expect(calls.flatMap((c) => c.where.id.in)).toHaveLength(50);
  });

  it('keeps manually-flagged answers (null verdict) in their own group', async () => {
    const { tx, calls } = fakeTx();
    await writeGradedAnswers(tx, [
      { id: 'a1', isCorrect: null, awardedPoints: 0 },
      { id: 'a2', isCorrect: true, awardedPoints: 3 },
      { id: 'a3', isCorrect: null, awardedPoints: 0 },
    ]);

    expect(calls).toHaveLength(2);
    const manual = calls.find((c) => c.data.isCorrect === null)!;
    expect(manual.where.id.in).toEqual(['a1', 'a3']);
  });

  it('separates equal-verdict rows that carry different points', async () => {
    const { tx, calls } = fakeTx();
    await writeGradedAnswers(tx, [
      { id: 'a1', isCorrect: true, awardedPoints: 1 },
      { id: 'a2', isCorrect: true, awardedPoints: 2 },
    ]);

    expect(calls).toHaveLength(2);
  });

  it('issues no statement at all for an empty paper', async () => {
    const { tx, calls } = fakeTx();
    await writeGradedAnswers(tx, []);
    expect(calls).toHaveLength(0);
  });
});
