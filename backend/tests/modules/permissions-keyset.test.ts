/**
 * Backend unit test — optional keyset paging on GET /admin/users
 * (permissions.routes.ts, the r441 N3 slice; the r395 pattern). OWNER
 * caller (USERS_MANAGE from DEFAULT_ROLE_CAPABILITIES; null governance
 * context by definition): without ?cursor the window is the offset page
 * it always was (skip/take, same meta, no nextCursor); ?cursor= (empty)
 * starts a walk, ?cursor=<id> continues it, `meta.nextCursor` appears
 * only in cursor mode. The id tiebreaker joins the orderBy in both
 * modes. The role/q filters and the governance scope builder keep
 * riding both modes. The default limit stays 200 (the old silent cap).
 *
 * DB-free: the REAL app on an ephemeral port, prisma mocked (incl. the
 * capability rig's rolePermission/userPermission reads), JWT signed via
 * signAccessToken (the client-error-keyset.test.ts pattern).
 */
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { AddressInfo } from 'node:net';
import { Role } from '@prisma/client';

vi.mock('../../src/db.js', () => ({
  prisma: {
    user: { findUnique: vi.fn(), findMany: vi.fn(), count: vi.fn() },
    membership: { findFirst: vi.fn() },
    rolePermission: { findMany: vi.fn() },
    userPermission: { findMany: vi.fn() },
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

const findMany = vi.mocked(prisma.user.findMany);
const count = vi.mocked(prisma.user.count);

const rows = (n: number) =>
  Array.from({ length: n }, (_, i) => ({
    id: `u${i + 1}`,
    email: 'user@ulara.dev',
    role: Role.STUDENT,
    firstName: 'طالب',
    lastName: 'الجامعة',
    avatarColor: '#123456',
    avatarInitials: 'طج',
    isActive: true,
    createdAt: new Date(),
  }));
let token: string;

beforeEach(async () => {
  vi.clearAllMocks();
  // authMiddleware's seat + getGovernanceScope's seat (OWNER → null scope)
  vi.mocked(prisma.user.findUnique).mockResolvedValue({
    id: 'owner-1',
    firstName: 'مالك',
    lastName: 'المنصة',
    email: 'owner@ulara.dev',
    role: Role.OWNER,
  } as never);
  vi.mocked(prisma.membership.findFirst).mockResolvedValue(null as never);
  // the capability rig: OWNER's default caps carry USERS_MANAGE — the two
  // DB seats (rolePermission cache + userPermission overrides) come back empty.
  vi.mocked(prisma.rolePermission.findMany).mockResolvedValue([] as never);
  vi.mocked(prisma.userPermission.findMany).mockResolvedValue([] as never);
  token = `Bearer ${signAccessToken('owner-1', Role.OWNER, null)}`;
  findMany.mockResolvedValue(rows(3) as never);
  count.mockResolvedValue(9 as never);
});

const get = (query: string) =>
  fetch(`${baseUrl}/api/v1/admin/users?${query}`, { headers: { authorization: token } }).then((r) =>
    r.json() as Promise<{ data: { id: string }[]; meta: Record<string, unknown> }>,
  );

describe('GET /admin/users — keyset paging (additive, r441)', () => {
  it('without cursor: the offset window it always was — default limit 200, byte-identical contract', async () => {
    const body = await get('');
    expect(findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        skip: 0,
        take: 200,
        orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
      }),
    );
    expect(body.data.map((r) => r.id)).toEqual(['u1', 'u2', 'u3']);
    expect(body.meta).toMatchObject({ page: 1, limit: 200, total: 9, totalPages: 1 });
    expect(body.meta.nextCursor).toBeUndefined();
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
    const body = await get('cursor=u9&limit=3');
    expect(findMany).toHaveBeenCalledWith(
      expect.objectContaining({ cursor: { id: 'u9' }, skip: 1, take: 4 }),
    );
    expect(body.data.map((r) => r.id)).toEqual(['u1', 'u2', 'u3']);
    expect(body.meta.nextCursor).toBe('u3');
  });

  it('the last page of a walk: lookahead absent → nextCursor null', async () => {
    findMany.mockResolvedValue(rows(2) as never); // fewer than limit+1
    const body = await get('cursor=u7&limit=3');
    expect(body.data.map((r) => r.id)).toEqual(['u1', 'u2']);
    expect(body.meta.nextCursor).toBeNull();
  });

  it('the role + q filters keep riding the cursor walk', async () => {
    await get('cursor=&role=STUDENT&q=احمد');
    expect(findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          role: 'STUDENT',
          OR: [
            { email: { contains: 'احمد', mode: 'insensitive' } },
            { firstName: { contains: 'احمد', mode: 'insensitive' } },
            { lastName: { contains: 'احمد', mode: 'insensitive' } },
          ],
        }),
        take: 201, // default limit 200 + the lookahead row
      }),
    );
  });
});
