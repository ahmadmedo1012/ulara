/**
 * Backend unit test — optional keyset paging on GET /client-errors
 * (client-error.routes.ts, the r441 N3 slice). Backward compatible:
 * without ?cursor the window is the offset page it always was
 * (skip/take, same meta incl. `unreviewed`, no nextCursor);
 * ?cursor= (empty) starts a walk, ?cursor=<id> continues it,
 * `meta.nextCursor` appears only in cursor mode and `unreviewed`
 * rides both. The id tiebreaker joins the orderBy in both modes
 * (deterministic position for same-second rows).
 *
 * DB-free: the REAL app on an ephemeral port, prisma mocked, JWT signed
 * via signAccessToken (the me-inbox-cursor.test.ts pattern).
 */
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { AddressInfo } from 'node:net';
import { Role } from '@prisma/client';

vi.mock('../../src/db.js', () => ({
  prisma: {
    user: { findUnique: vi.fn() },
    membership: { findFirst: vi.fn() },
    clientError: { findMany: vi.fn(), count: vi.fn() },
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

const findMany = vi.mocked(prisma.clientError.findMany);
const count = vi.mocked(prisma.clientError.count);

const rows = (n: number) => Array.from({ length: n }, (_, i) => ({ id: `e${i + 1}` }));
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
  fetch(`${baseUrl}/api/v1/client-errors?${query}`, { headers: { authorization: token } }).then((r) =>
    r.json() as Promise<{ data: { id: string }[]; meta: Record<string, unknown> }>,
  );

describe('GET /client-errors — keyset paging (additive, r441)', () => {
  it('without cursor: the offset window it always was (byte-identical contract)', async () => {
    const body = await get('page=2&limit=20');
    expect(findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        skip: 20,
        take: 20,
        orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
      }),
    );
    expect(body.data.map((r) => r.id)).toEqual(['e1', 'e2', 'e3']);
    expect(body.meta).toMatchObject({ page: 2, limit: 20, total: 9, totalPages: 1, unreviewed: 9 });
    expect(body.meta.nextCursor).toBeUndefined();
    // count called twice: the filtered total + the unreviewed badge
    expect(count).toHaveBeenCalledTimes(2);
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
    const body = await get('cursor=e9&limit=3');
    expect(findMany).toHaveBeenCalledWith(
      expect.objectContaining({ cursor: { id: 'e9' }, skip: 1, take: 4 }),
    );
    expect(body.data.map((r) => r.id)).toEqual(['e1', 'e2', 'e3']);
    expect(body.meta.nextCursor).toBe('e3');
    expect(body.meta.unreviewed).toBe(9);
  });

  it('the last page of a walk: lookahead absent → nextCursor null', async () => {
    findMany.mockResolvedValue(rows(2) as never); // fewer than limit+1
    const body = await get('cursor=e7&limit=3');
    expect(body.data.map((r) => r.id)).toEqual(['e1', 'e2']);
    expect(body.meta.nextCursor).toBeNull();
  });

  it('the kind + reviewed filters keep riding both modes', async () => {
    await get('kind=crash&reviewed=yes&page=1');
    expect(findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { kind: 'crash', NOT: { reviewedAt: null } },
      }),
    );
    await get('cursor=&kind=crash&reviewed=all');
    expect(findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { kind: 'crash' }, take: 21 }),
    );
  });
});
