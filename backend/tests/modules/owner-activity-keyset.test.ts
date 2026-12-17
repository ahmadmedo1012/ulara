/**
 * Backend unit test — optional keyset paging on GET /owner/activity
 * (owner.routes.ts, the r441 N3 slice) + the A4 filter seats repaired
 * (r441 N5): entityType/entityId documented since r359 A4 but previously
 * passed to prisma as unknown field keys (500 on any use) — the route
 * now maps them onto the model's resourceType/resourceId, and `q`
 * searches action+resourceType.
 *
 * Keyset: without ?cursor the window is the offset page it always was
 * (skip/take, same meta, no nextCursor); ?cursor= (empty) starts a walk,
 * ?cursor=<id> continues it, `meta.nextCursor` appears only in cursor
 * mode. The id tiebreaker joins the orderBy in both modes.
 *
 * DB-free: the REAL app on an ephemeral port, prisma mocked, JWT signed
 * via signAccessToken (the client-error-keyset.test.ts pattern).
 */
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { AddressInfo } from 'node:net';
import { Role } from '@prisma/client';

vi.mock('../../src/db.js', () => ({
  prisma: {
    user: { findUnique: vi.fn() },
    membership: { findFirst: vi.fn() },
    auditLog: { findMany: vi.fn(), count: vi.fn() },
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

const findMany = vi.mocked(prisma.auditLog.findMany);
const count = vi.mocked(prisma.auditLog.count);

const rows = (n: number) => Array.from({ length: n }, (_, i) => ({ id: `a${i + 1}` }));
let token: string;

beforeEach(async () => {
  vi.clearAllMocks();
  vi.mocked(prisma.user.findUnique).mockResolvedValue({
    id: 'owner-1',
    firstName: 'مالك',
    lastName: 'المنصة',
    email: 'owner@ulara.dev',
    role: Role.OWNER,
  } as never);
  vi.mocked(prisma.membership.findFirst).mockResolvedValue(null as never);
  token = `Bearer ${signAccessToken('owner-1', Role.OWNER, null)}`;
  findMany.mockResolvedValue(rows(3) as never);
  count.mockResolvedValue(9 as never);
});

const get = (query: string) =>
  fetch(`${baseUrl}/api/v1/owner/activity?${query}`, { headers: { authorization: token } }).then((r) =>
    r.json() as Promise<{ data: { id: string }[]; meta: Record<string, unknown> }>,
  );

describe('GET /owner/activity — keyset paging + the A4 filter seats repaired (r441)', () => {
  it('without cursor: the offset window it always was (byte-identical contract)', async () => {
    const body = await get('page=2&limit=20');
    expect(findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        skip: 20,
        take: 20,
        orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
      }),
    );
    expect(body.data.map((r) => r.id)).toEqual(['a1', 'a2', 'a3']);
    expect(body.meta).toMatchObject({ page: 2, limit: 20, total: 9, totalPages: 1 });
    expect(body.meta.nextCursor).toBeUndefined();
  });

  it('the A4 filter seats repaired: entityType/entityId map onto resourceType/resourceId (not the unknown prisma keys)', async () => {
    await get('entityType=User&entityId=u7&actorId=owner-2&action=LOGIN&page=1');
    expect(findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { resourceType: 'User', resourceId: 'u7', userId: 'owner-2', action: 'LOGIN' },
      }),
    );
  });

  it('q searches action + resourceType (the repaired seat — entityType was never a model field)', async () => {
    await get('q=login&page=1');
    expect(findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          OR: [
            { action: { contains: 'login', mode: 'insensitive' } },
            { resourceType: { contains: 'login', mode: 'insensitive' } },
          ],
        },
      }),
    );
  });

  it('cursor= (empty) starts a walk: limit+1 lookahead, no skip, no cursor seat', async () => {
    const body = await get('cursor=&limit=3');
    expect(findMany).toHaveBeenCalledTimes(1);
    const call = findMany.mock.calls[0]![0] as Record<string, unknown>;
    expect(call.take).toBe(4);
    expect(call.skip).toBeUndefined();
    expect(call.cursor).toBeUndefined();
    expect(body.meta).toMatchObject({ limit: 3, total: 9 });
  });

  it('cursor=<id> continues the walk from the row after that id; nextCursor = last row kept', async () => {
    findMany.mockResolvedValue(rows(4) as never); // lookahead row present
    const body = await get('cursor=a9&limit=3');
    expect(findMany).toHaveBeenCalledWith(
      expect.objectContaining({ cursor: { id: 'a9' }, skip: 1, take: 4 }),
    );
    expect(body.data.map((r) => r.id)).toEqual(['a1', 'a2', 'a3']);
    expect(body.meta.nextCursor).toBe('a3');
  });

  it('the last page of a walk: lookahead absent → nextCursor null', async () => {
    findMany.mockResolvedValue(rows(2) as never); // fewer than limit+1
    const body = await get('cursor=a7&limit=3');
    expect(body.data.map((r) => r.id)).toEqual(['a1', 'a2']);
    expect(body.meta.nextCursor).toBeNull();
  });

  it('the composable filters keep riding the cursor walk (resourceType seat in cursor mode)', async () => {
    await get('cursor=&entityType=User&from=2026-01-01T00:00:00Z');
    expect(findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          resourceType: 'User',
          createdAt: { gte: new Date('2026-01-01T00:00:00.000Z') },
        },
        take: 21,
      }),
    );
  });
});
