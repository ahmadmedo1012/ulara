/**
 * Backend unit test — optional keyset paging on GET /admin/students and
 * GET /admin/papers (admin-extras.routes.ts, the r441 N3 slice; the
 * r395 pattern). OWNER caller (platform-wide view — no institution
 * context resolution): without ?cursor the window is the offset page it
 * always was (skip/take, same meta, no nextCursor); ?cursor= (empty)
 * starts a walk, ?cursor=<id> continues it, `meta.nextCursor` appears
 * only in cursor mode. The id tiebreaker joins the orderBy in both
 * modes. The students roster keeps its profile projection (the folded
 * `studentProfile` seat) and the papers list keeps decToNum.
 *
 * DB-free: the REAL app on an ephemeral port, prisma mocked, JWT signed
 * via signAccessToken (the client-error-keyset.test.ts pattern).
 */
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { AddressInfo } from 'node:net';
import { Role } from '@prisma/client';

vi.mock('../../src/db.js', () => ({
  prisma: {
    user: { findUnique: vi.fn(), findMany: vi.fn(), count: vi.fn() },
    membership: { findFirst: vi.fn() },
    researchPaper: { findMany: vi.fn(), count: vi.fn() },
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
const userFindMany = vi.mocked(prisma.user.findMany);
const userCount = vi.mocked(prisma.user.count);
const paperFindMany = vi.mocked(prisma.researchPaper.findMany);
const paperCount = vi.mocked(prisma.researchPaper.count);

const rows = (n: number, prefix = 's') =>
  Array.from({ length: n }, (_, i) => ({
    id: `${prefix}${i + 1}`,
    email: 's@ulara.dev',
    firstName: 'طالب',
    lastName: 'العلوم',
    isActive: true,
    avatarColor: '#123456',
    avatarInitials: 'طع',
    createdAt: new Date(),
    studentProfiles: [{ universityId: 'u-1', year: 1, gpa: 3.5, totalXp: 100, level: 2 }],
  }));
let token: string;

beforeEach(async () => {
  vi.clearAllMocks();
  // authMiddleware's seat + getGovernanceScope's seat (OWNER → null scope)
  userFindUnique.mockResolvedValue({
    id: 'owner-1',
    firstName: 'مالك',
    lastName: 'المنصة',
    email: 'owner@ulara.dev',
    role: Role.OWNER,
  } as never);
  vi.mocked(prisma.membership.findFirst).mockResolvedValue(null as never);
  token = `Bearer ${signAccessToken('owner-1', Role.OWNER, null)}`;
  userFindMany.mockResolvedValue(rows(3) as never);
  userCount.mockResolvedValue(9 as never);
  paperFindMany.mockResolvedValue(
    Array.from({ length: 3 }, (_, i) => ({ id: `p${i + 1}`, title: 'بحث', status: 'PUBLISHED' })) as never,
  );
  paperCount.mockResolvedValue(9 as never);
});

const get = (path: string, query: string) =>
  fetch(`${baseUrl}/api/v1/admin${path}?${query}`, { headers: { authorization: token } }).then((r) =>
    r.json() as Promise<{ data: Record<string, unknown>[]; meta: Record<string, unknown> }>,
  );

describe('GET /admin/students — keyset paging (additive, r441)', () => {
  it('without cursor: the offset window it always was (byte-identical contract)', async () => {
    const body = await get('/students', 'page=2&limit=20');
    expect(userFindMany).toHaveBeenCalledWith(
      expect.objectContaining({
        skip: 20,
        take: 20,
        orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
      }),
    );
    expect(body.data.map((r) => r.id)).toEqual(['s1', 's2', 's3']);
    expect(body.meta).toMatchObject({ page: 2, limit: 20, total: 9, totalPages: 1 });
    expect(body.meta.nextCursor).toBeUndefined();
  });

  it('cursor= (empty) starts a walk: limit+1 lookahead, no skip, no cursor seat; the folded profile seat rides', async () => {
    const body = await get('/students', 'cursor=&limit=3');
    const call = userFindMany.mock.calls[0]![0] as Record<string, unknown>;
    expect(call.take).toBe(4);
    expect(call.skip).toBeUndefined();
    expect(call.cursor).toBeUndefined();
    expect(body.data[0]).toMatchObject({ studentProfile: { universityId: 'u-1' } });
  });

  it('cursor=<id> continues the walk; nextCursor = last row kept', async () => {
    userFindMany.mockResolvedValue(rows(4) as never); // lookahead row present
    const body = await get('/students', 'cursor=s9&limit=3');
    expect(userFindMany).toHaveBeenCalledWith(
      expect.objectContaining({ cursor: { id: 's9' }, skip: 1, take: 4 }),
    );
    expect(body.data.map((r) => r.id)).toEqual(['s1', 's2', 's3']);
    expect(body.meta.nextCursor).toBe('s3');
  });

  it('the governance scope + faculty filter keep riding the cursor walk', async () => {
    await get('/students', 'cursor=&facultyId=ckm5e2h0h0000g0x4g8e5z9hh&limit=5');
    const call = userFindMany.mock.calls[0]![0] as { where: Record<string, unknown>; take: number };
    expect(call.where).toMatchObject({ studentProfiles: { some: { facultyId: 'ckm5e2h0h0000g0x4g8e5z9hh' } } });
    expect(call.take).toBe(6);
  });
});

describe('GET /admin/papers — keyset paging (additive, r441)', () => {
  it('without cursor: the offset window it always was (byte-identical contract)', async () => {
    const body = await get('/papers', 'page=2&limit=20');
    expect(paperFindMany).toHaveBeenCalledWith(
      expect.objectContaining({
        skip: 20,
        take: 20,
        orderBy: [{ uploadedAt: 'desc' }, { id: 'asc' }],
      }),
    );
    expect(body.data.map((r) => r.id)).toEqual(['p1', 'p2', 'p3']);
    expect(body.meta).toMatchObject({ page: 2, limit: 20, total: 9, totalPages: 1 });
    expect(body.meta.nextCursor).toBeUndefined();
  });

  it('cursor= (empty) starts a walk: limit+1 lookahead, no skip', async () => {
    await get('/papers', 'cursor=&limit=3');
    const call = paperFindMany.mock.calls[0]![0] as Record<string, unknown>;
    expect(call.take).toBe(4);
    expect(call.skip).toBeUndefined();
    expect(call.cursor).toBeUndefined();
  });

  it('cursor=<id> continues the walk; the status filter rides it', async () => {
    paperFindMany.mockResolvedValue(
      Array.from({ length: 4 }, (_, i) => ({ id: `p${i + 1}` })) as never,
    );
    const body = await get('/papers', 'cursor=p9&limit=3&status=PUBLISHED');
    expect(paperFindMany).toHaveBeenCalledWith(
      expect.objectContaining({
        cursor: { id: 'p9' },
        skip: 1,
        take: 4,
        where: expect.objectContaining({ status: 'PUBLISHED' }),
      }),
    );
    expect(body.meta.nextCursor).toBe('p3');
  });

  it('the last page of a walk: lookahead absent → nextCursor null', async () => {
    paperFindMany.mockResolvedValue(
      Array.from({ length: 2 }, (_, i) => ({ id: `p${i + 1}` })) as never,
    );
    const body = await get('/papers', 'cursor=p7&limit=3');
    expect(body.meta.nextCursor).toBeNull();
  });
});
