/**
 * Backend unit test — optional keyset paging on GET /jobs
 * (catalog.routes.ts, the r444 offset→cursor slice; the r395 pattern). Any
 * authenticated caller (the route rides the router-level authMiddleware, no
 * role gate): without ?cursor the window is the offset page it always was
 * (skip/take, same meta, no nextCursor); ?cursor= (empty) starts a walk,
 * ?cursor=<id> continues it, `meta.nextCursor` appears only in cursor mode.
 * The id tiebreaker joins the orderBy in both modes (postedAt desc keeps the
 * browse order). The category + q filters keep riding both modes. The
 * `appliedJobIds` seat (jobsListPayload, audit 15-d P2-10) is bounded by the
 * TRIMMED page (paged.rows), never the look-ahead row. Default limit stays 20.
 *
 * DB-free: the REAL app on an ephemeral port, prisma mocked (the seats are the
 * route's job.findMany/count + jobApplication.findMany — authMiddleware reads
 * the JWT), JWT signed via signAccessToken (the permissions-keyset.test.ts
 * pattern).
 */
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { AddressInfo } from 'node:net';
import { Role } from '@prisma/client';

vi.mock('../../src/db.js', () => ({
  prisma: {
    job: { findMany: vi.fn(), count: vi.fn() },
    jobApplication: { findMany: vi.fn() },
  },
  withRetry: vi.fn(),
}));

import { createApp } from '../../src/app.js';
import { prisma } from '../../src/db.js';
import { signAccessToken } from '../../src/lib/jwt.js';

let baseUrl: string;
let server: ReturnType<ReturnType<typeof createApp>['listen']>;

beforeAll(() => {
  server = createApp().listen(0);
  baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});
afterAll(
  () =>
    new Promise<void>((resolve, reject) => {
      server.close((err) => (err ? reject(err) : resolve()));
    }),
);

const findMany = vi.mocked(prisma.job.findMany);
const count = vi.mocked(prisma.job.count);
const appFindMany = vi.mocked(prisma.jobApplication.findMany);

const rows = (n: number) =>
  Array.from({ length: n }, (_, i) => ({
    id: `j${i + 1}`,
    title: 'وظيفة',
    company: 'شركة',
    category: 'tech',
    postedAt: new Date(),
  }));
let token: string;

beforeEach(async () => {
  vi.clearAllMocks();
  token = `Bearer ${signAccessToken('stu-1', Role.STUDENT, null)}`;
  findMany.mockResolvedValue(rows(3) as never);
  count.mockResolvedValue(9 as never);
  appFindMany.mockResolvedValue([] as never);
});

const get = (query: string) =>
  fetch(`${baseUrl}/api/v1/jobs?${query}`, { headers: { authorization: token } }).then((r) =>
    r.json() as Promise<{ data: { id: string }[]; meta: Record<string, unknown>; appliedJobIds: string[] }>,
  );

describe('GET /jobs — keyset paging (additive, r444)', () => {
  it('without cursor: the offset window it always was — default limit 20, byte-identical contract', async () => {
    const body = await get('');
    expect(findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        skip: 0,
        take: 20,
        orderBy: [{ postedAt: 'desc' }, { id: 'asc' }],
      }),
    );
    expect(body.data.map((r) => r.id)).toEqual(['j1', 'j2', 'j3']);
    expect(body.meta).toMatchObject({ page: 1, limit: 20, total: 9, totalPages: 1 });
    expect(body.meta.nextCursor).toBeUndefined();
    expect(body.appliedJobIds).toEqual([]);
  });

  it('cursor= (empty) starts a walk: limit+1 lookahead, no skip, no cursor seat', async () => {
    const body = await get('cursor=&limit=3');
    const call = findMany.mock.calls[0]![0] as Record<string, unknown>;
    expect(call.take).toBe(4);
    expect(call.skip).toBeUndefined();
    expect(call.cursor).toBeUndefined();
    expect(body.meta).toMatchObject({ limit: 3, total: 9 });
  });

  it('cursor=<id> continues the walk; nextCursor = last row kept; appliedJobIds bounded by the trimmed page', async () => {
    findMany.mockResolvedValue(rows(4) as never); // lookahead row present
    appFindMany.mockResolvedValue([{ jobId: 'j2' }] as never);
    const body = await get('cursor=j9&limit=3');
    expect(findMany).toHaveBeenCalledWith(
      expect.objectContaining({ cursor: { id: 'j9' }, skip: 1, take: 4 }),
    );
    expect(body.data.map((r) => r.id)).toEqual(['j1', 'j2', 'j3']);
    expect(body.meta.nextCursor).toBe('j3');
    // The look-ahead row (j4) is trimmed, so the application lookup only
    // sees j1..j3 — the `in` list is the trimmed page, not the raw rows.
    expect(appFindMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { userId: 'stu-1', jobId: { in: ['j1', 'j2', 'j3'] } } }),
    );
    expect(body.appliedJobIds).toEqual(['j2']);
  });

  it('the last page of a walk: lookahead absent → nextCursor null', async () => {
    findMany.mockResolvedValue(rows(2) as never); // fewer than limit+1
    const body = await get('cursor=j7&limit=3');
    expect(body.data.map((r) => r.id)).toEqual(['j1', 'j2']);
    expect(body.meta.nextCursor).toBeNull();
  });

  it('the category + q filters keep riding the cursor walk', async () => {
    await get('cursor=&category=tech&q=وظيفة');
    expect(findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          category: 'tech',
          OR: [
            { title: { contains: 'وظيفة', mode: 'insensitive' } },
            { company: { contains: 'وظيفة', mode: 'insensitive' } },
          ],
        }),
        take: 21, // default limit 20 + the lookahead row
      }),
    );
  });
});