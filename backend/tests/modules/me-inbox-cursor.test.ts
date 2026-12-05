/**
 * Backend unit test — optional keyset paging on GET /notifications and
 * GET /messages (me.routes.ts). Backward compatible: without ?cursor the
 * response is the offset page it always was (skip/take, same meta, same
 * `unread`); ?cursor= (empty) starts a walk and ?cursor=<id> continues it,
 * `meta.nextCursor` appears only in cursor mode, and `unread` rides both.
 *
 * DB-free: the REAL app on an ephemeral port, prisma mocked, JWT signed
 * via signAccessToken (the me-messages-link.test.ts pattern).
 */
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { AddressInfo } from 'node:net';
import { Role } from '@prisma/client';

vi.mock('../../src/db.js', () => ({
  prisma: {
    user: { findUnique: vi.fn() },
    membership: { findFirst: vi.fn() },
    notification: { findMany: vi.fn(), count: vi.fn() },
    message: { findMany: vi.fn(), count: vi.fn() },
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

const INSTITUTION = 'inst-inbox-cursor';
const notifFindMany = vi.mocked(prisma.notification.findMany);
const notifCount = vi.mocked(prisma.notification.count);
const msgFindMany = vi.mocked(prisma.message.findMany);
const msgCount = vi.mocked(prisma.message.count);

const rows = (n: number) => Array.from({ length: n }, (_, i) => ({ id: `r${i + 1}` }));

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(prisma.user.findUnique).mockResolvedValue({ firstName: 'x' } as never);
  vi.mocked(prisma.membership.findFirst).mockResolvedValue({ id: 'm1', institutionId: INSTITUTION } as never);
  notifFindMany.mockResolvedValue(rows(3) as never);
  notifCount.mockResolvedValueOnce(9 as never).mockResolvedValueOnce(4 as never);
  msgFindMany.mockResolvedValue(rows(3) as never);
  msgCount.mockResolvedValueOnce(9 as never).mockResolvedValueOnce(2 as never);
});

const get = (path: string, who: string) =>
  fetch(`${baseUrl}/api/v1${path}`, {
    headers: { authorization: `Bearer ${signAccessToken(who, Role.STUDENT, INSTITUTION)}` },
  });

describe('GET /notifications — optional cursor', () => {
  it('no cursor: offset page and meta exactly as before (no nextCursor), unread kept', async () => {
    const res = await get('/notifications?page=2&limit=3', 'u-n1');
    expect(res.status).toBe(200);
    const body = (await res.json()) as { data: unknown[]; meta: Record<string, unknown> };
    expect(notifFindMany).toHaveBeenCalledWith({
      where: { userId: 'u-n1' },
      skip: 3,
      take: 3,
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    });
    expect(body.data).toHaveLength(3);
    expect(body.meta).toMatchObject({ page: 2, limit: 3, total: 9, unread: 4 });
    expect('nextCursor' in body.meta).toBe(false);
  });

  it('?cursor= (empty) starts a walk: limit+1 read, nextCursor when more exist', async () => {
    notifFindMany.mockResolvedValue(rows(4) as never);
    const res = await get('/notifications?limit=3&cursor=', 'u-n2');
    const body = (await res.json()) as { data: { id: string }[]; meta: Record<string, unknown> };
    expect(notifFindMany).toHaveBeenCalledWith(expect.objectContaining({ take: 4 }));
    expect(body.data.map((r) => r.id)).toEqual(['r1', 'r2', 'r3']);
    expect(body.meta).toMatchObject({ nextCursor: 'r3', unread: 4 });
  });

  it('?cursor=<id> continues after that row and ends with nextCursor null', async () => {
    notifFindMany.mockResolvedValue(rows(2) as never);
    const res = await get('/notifications?limit=3&cursor=r3', 'u-n3');
    const body = (await res.json()) as { meta: Record<string, unknown> };
    expect(notifFindMany).toHaveBeenCalledWith(
      expect.objectContaining({ cursor: { id: 'r3' }, skip: 1, take: 4 }),
    );
    expect(body.meta).toMatchObject({ nextCursor: null });
  });
});

describe('GET /messages — optional cursor', () => {
  it('no cursor: offset page as before, unread kept, no nextCursor', async () => {
    const res = await get('/messages?page=1&limit=3', 'u-m1');
    const body = (await res.json()) as { meta: Record<string, unknown> };
    expect(msgFindMany).toHaveBeenCalledWith(
      expect.objectContaining({ skip: 0, take: 3, orderBy: [{ createdAt: 'desc' }, { id: 'desc' }] }),
    );
    expect(body.meta).toMatchObject({ total: 9, unread: 2 });
    expect('nextCursor' in body.meta).toBe(false);
  });

  it('?cursor= starts a walk with nextCursor and keeps unread', async () => {
    msgFindMany.mockResolvedValue(rows(4) as never);
    const res = await get('/messages?limit=3&cursor=', 'u-m2');
    const body = (await res.json()) as { data: unknown[]; meta: Record<string, unknown> };
    expect(body.data).toHaveLength(3);
    expect(body.meta).toMatchObject({ nextCursor: 'r3', unread: 2 });
  });
});
