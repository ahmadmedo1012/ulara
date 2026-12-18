/**
 * Backend unit test — optional keyset paging on the BROAD GET /enrollments
 * (enrollments.routes.ts, the r444 offset→cursor slice; the r395 pattern). OWNER
 * caller (requireRole ADMIN/OWNER; platform-wide — callerInstitution null, so
 * the membership/governance target seats are NOT consulted; getGovernanceScope's
 * user.findUnique resolves to a null scope): the BROAD path (no studentId) rides
 * the keyset contract — without ?cursor= the window is byte-identical
 * (skip/take, same meta, no nextCursor); ?cursor= (empty) starts a walk,
 * ?cursor=<id> continues it, `meta.nextCursor` appears only in cursor mode. The id
 * tiebreaker joins the orderBy in both modes (enrolledAt desc keeps the browse
 * order). The PER-STUDENT path (studentId set) stays unbounded by design and
 * returns `{data: rows}` with no meta — it is NOT paginated. Default limit stays 20.
 *
 * DB-free: the REAL app on an ephemeral port, prisma mocked (the seats are
 * getGovernanceScope's user.findUnique + the route's enrollment.findMany/count —
 * authMiddleware reads the JWT), JWT via signAccessToken (the permissions-keyset
 * .test.ts pattern).
 */
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { AddressInfo } from 'node:net';
import { Role } from '@prisma/client';

vi.mock('../../src/db.js', () => ({
  prisma: {
    user: { findUnique: vi.fn() },
    enrollment: { findMany: vi.fn(), count: vi.fn() },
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

const userFindUnique = vi.mocked(prisma.user.findUnique);
const findMany = vi.mocked(prisma.enrollment.findMany);
const count = vi.mocked(prisma.enrollment.count);

const rows = (n: number) =>
  Array.from({ length: n }, (_, i) => ({
    id: `e${i + 1}`,
    progressPct: 50,
    status: 'active',
    enrolledAt: new Date(),
    offering: {
      id: `o${i + 1}`,
      term: '2026-FALL',
      room: 'R1',
      capacity: 40,
      course: { id: 'c1', name: 'مقرر', code: 'CS101', iconEmoji: '📘' },
      teacher: { id: 't1', firstName: 'أ', lastName: 'ب' },
    },
  }));
let token: string;

beforeEach(async () => {
  vi.clearAllMocks();
  // getGovernanceScope's seat: an OWNER actor resolves to a null scope.
  userFindUnique.mockResolvedValue({
    id: 'owner-1',
    role: Role.OWNER,
    scopeFacultyId: null,
  } as never);
  token = `Bearer ${signAccessToken('owner-1', Role.OWNER, null)}`;
  findMany.mockResolvedValue(rows(3) as never);
  count.mockResolvedValue(9 as never);
});

const get = (query: string) =>
  fetch(`${baseUrl}/api/v1/enrollments?${query}`, { headers: { authorization: token } }).then((r) =>
    r.json() as Promise<{ data: { id: string }[]; meta?: Record<string, unknown> }>,
  );

describe('GET /enrollments (broad) — keyset paging (additive, r444)', () => {
  it('without cursor: the offset window it always was — default limit 20, byte-identical contract', async () => {
    const body = await get('');
    expect(findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        skip: 0,
        take: 20,
        orderBy: [{ enrolledAt: 'desc' }, { id: 'asc' }],
      }),
    );
    expect(body.data.map((r) => r.id)).toEqual(['e1', 'e2', 'e3']);
    expect(body.meta).toMatchObject({ page: 1, limit: 20, total: 9, totalPages: 1 });
    expect(body.meta!.nextCursor).toBeUndefined();
  });

  it('cursor= (empty) starts a walk: limit+1 lookahead, no skip, no cursor seat', async () => {
    const body = await get('cursor=&limit=3');
    const call = findMany.mock.calls[0]![0] as Record<string, unknown>;
    expect(call.take).toBe(4);
    expect(call.skip).toBeUndefined();
    expect(call.cursor).toBeUndefined();
    expect(body.meta).toMatchObject({ limit: 3, total: 9 });
  });

  it('cursor=<id> continues the walk; nextCursor = last row kept', async () => {
    findMany.mockResolvedValue(rows(4) as never); // lookahead row present
    const body = await get('cursor=e9&limit=3');
    expect(findMany).toHaveBeenCalledWith(
      expect.objectContaining({ cursor: { id: 'e9' }, skip: 1, take: 4 }),
    );
    expect(body.data.map((r) => r.id)).toEqual(['e1', 'e2', 'e3']);
    expect(body.meta!.nextCursor).toBe('e3');
  });

  it('the last page of a walk: lookahead absent → nextCursor null', async () => {
    findMany.mockResolvedValue(rows(2) as never); // fewer than limit+1
    const body = await get('cursor=e7&limit=3');
    expect(body.data.map((r) => r.id)).toEqual(['e1', 'e2']);
    expect(body.meta!.nextCursor).toBeNull();
  });

  it('the per-student path stays unbounded and returns {data} with no meta', async () => {
    const body = await get('studentId=stu-1');
    const call = findMany.mock.calls[0]![0] as Record<string, unknown>;
    expect(call.skip).toBeUndefined();
    expect(call.take).toBeUndefined();
    expect(count).not.toHaveBeenCalled();
    expect(body.meta).toBeUndefined();
    expect(body.data.map((r) => r.id)).toEqual(['e1', 'e2', 'e3']);
  });
});