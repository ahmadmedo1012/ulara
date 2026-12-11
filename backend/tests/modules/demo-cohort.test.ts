/**
 * Backend unit test — `backend/src/modules/users/demo-cohort.ts`
 * (qwen4 audit 2026-12: zero-direct-import module). The sweep's safety
 * contract, pinned with a structural fake Prisma client (house pattern —
 * no DB needed):
 *  · the ONLY selector is the @demo.ulara.ly domain (never a flag column);
 *  · the sweep runs inside ONE transaction;
 *  · dependency order: children → profiles → memberships → users last;
 *  · an empty cohort deletes nothing;
 *  · demo posts' OTHERS' comments/reactions go with the post.
 */
import { describe, expect, it } from 'vitest';
import { demoCohortIds, demoCohortStats, removeDemoCohort } from '../../src/modules/users/demo-cohort';

type Call = { model: string; op: string; where: unknown };

function makeFake(opts: { ids: string[]; demoPosts?: { id: string }[] }) {
  const calls: Call[] = [];
  let transactions = 0;
  const model = (name: string) => ({
    findMany: async (args: { where?: unknown; select?: unknown } = {}) => {
      calls.push({ model: name, op: 'findMany', where: args?.where });
      if (name === 'user') return opts.ids.map((id) => ({ id }));
      if (name === 'post') return opts.demoPosts ?? [];
      return [];
    },
    deleteMany: async (args: { where?: unknown } = {}) => {
      calls.push({ model: name, op: 'deleteMany', where: args?.where });
      return { count: name === 'user' ? opts.ids.length : 1 };
    },
    count: async (args: { where?: unknown } = {}) => {
      calls.push({ model: name, op: 'count', where: args?.where });
      return 3;
    },
  });
  const prisma: unknown = new Proxy(
    {},
    {
      get(_t, prop) {
        if (prop === '$transaction') {
          return async (fn: (tx: unknown) => Promise<unknown>) => {
            transactions += 1;
            return fn(prisma); // tx is the same structural fake
          };
        }
        return model(String(prop));
      },
    },
  );
  return { prisma: prisma as never, calls, transactionCount: () => transactions };
}

describe('demoCohortIds — the domain is the ONLY selector', () => {
  it('selects by endsWith @demo.ulara.ly, projecting id only', async () => {
    const { prisma, calls } = makeFake({ ids: ['d1', 'd2'] });
    const ids = await demoCohortIds(prisma);
    expect(ids).toEqual(['d1', 'd2']);
    const find = calls.find((c) => c.model === 'user' && c.op === 'findMany');
    expect(find?.where).toEqual({ email: { endsWith: '@demo.ulara.ly' } });
    // No flag column, no role filter — the WHERE reads the domain only.
    expect(JSON.stringify(find?.where)).not.toContain('isDemo');
  });
});

describe('demoCohortStats', () => {
  it('an empty cohort short-circuits to zeros without any count query', async () => {
    const { prisma, calls } = makeFake({ ids: [] });
    expect(await demoCohortStats(prisma)).toEqual({
      students: 0, enrollments: 0, grades: 0, watchEvents: 0, submissions: 0,
    });
    expect(calls.filter((c) => c.op === 'count')).toHaveLength(0);
  });

  it('counts activity scoped to the cohort ids', async () => {
    const { prisma, calls } = makeFake({ ids: ['d1', 'd2'] });
    const stats = await demoCohortStats(prisma);
    expect(stats.students).toBe(2);
    const counts = calls.filter((c) => c.op === 'count');
    expect(counts.map((c) => c.model)).toEqual(['enrollment', 'grade', 'watchEvent', 'submission']);
    for (const c of counts) {
      expect((c.where as { studentId?: { in?: string[] } }).studentId?.in).toEqual(['d1', 'd2']);
    }
  });
});

describe('removeDemoCohort — the ordered sweep', () => {
  it('an empty cohort runs ONE transaction and deletes nothing', async () => {
    const { prisma, calls, transactionCount } = makeFake({ ids: [] });
    expect(await removeDemoCohort(prisma)).toBe(0);
    expect(transactionCount()).toBe(1);
    expect(calls.filter((c) => c.op === 'deleteMany')).toHaveLength(0);
  });

  it('deletes children first, profiles, memberships — and the USERS last', async () => {
    const { prisma, calls } = makeFake({ ids: ['d1', 'd2'] });
    expect(await removeDemoCohort(prisma)).toBe(2);
    const deletes = calls.filter((c) => c.op === 'deleteMany').map((c) => c.model);
    // The tail order is the FK-safe order: studentProfile → membership → user.
    expect(deletes.slice(-3)).toEqual(['studentProfile', 'membership', 'user']);
    // Academic activity precedes the profile deletion.
    expect(deletes.indexOf('enrollment')).toBeLessThan(deletes.indexOf('studentProfile'));
    expect(deletes.indexOf('examAttempt')).toBeLessThan(deletes.indexOf('studentProfile'));
  });

  it('every deleteMany is scoped to the cohort ids — never a bare or email-based delete', async () => {
    const { prisma, calls } = makeFake({ ids: ['d1', 'd2'] });
    await removeDemoCohort(prisma);
    for (const c of calls.filter((x) => x.op === 'deleteMany')) {
      const where = JSON.stringify(c.where);
      expect(where).toContain('"in"');
      expect(where).toContain('d1');
      expect(where).not.toContain('endsWith'); // ids resolved once, domain never re-read mid-sweep
    }
  });

  it('exam answers are reached through the attempt nesting', async () => {
    const { prisma, calls } = makeFake({ ids: ['d1'] });
    await removeDemoCohort(prisma);
    const ea = calls.find((c) => c.model === 'examAnswer' && c.op === 'deleteMany');
    expect((ea?.where as { attempt?: { studentId?: { in?: string[] } } }).attempt?.studentId?.in).toEqual(['d1']);
  });

  it('with demo posts, OTHERS\' comments and reactions on those posts go too', async () => {
    const { prisma, calls } = makeFake({ ids: ['d1'], demoPosts: [{ id: 'p1' }] });
    await removeDemoCohort(prisma);
    const pc = calls.find((c) => c.model === 'postComment' && c.op === 'deleteMany');
    const where = pc?.where as { OR?: Array<Record<string, unknown>> };
    expect(where.OR?.length).toBe(2); // authorId OR postId
    expect(JSON.stringify(where.OR)).toContain('p1');
  });

  it('without demo posts, the comment/reaction deletes are author/user-scoped only', async () => {
    const { prisma, calls } = makeFake({ ids: ['d1'], demoPosts: [] });
    await removeDemoCohort(prisma);
    const pc = calls.find((c) => c.model === 'postComment' && c.op === 'deleteMany');
    expect(pc?.where).toEqual({ authorId: { in: ['d1'] } }); // no OR, no postId branch
  });
});