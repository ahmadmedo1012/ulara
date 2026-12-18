/**
 * Backend unit test — optional keyset paging on GET /library/books
 * (catalog.routes.ts, the r444 offset→cursor slice; the r395 pattern). Any
 * authenticated caller (the route rides the router-level authMiddleware, no
 * role gate): without ?cursor the window is the offset page it always was
 * (skip/take, same meta, no nextCursor); ?cursor= (empty) starts a walk,
 * ?cursor=<id> continues it, `meta.nextCursor` appears only in cursor mode.
 * The id tiebreaker joins the orderBy in both modes (title asc keeps the
 * browse order). The category + q filters keep riding both modes. Default
 * limit stays 20 (paginationSchema).
 *
 * DB-free: the REAL app on an ephemeral port, prisma mocked (the only seats
 * are the route's book.findMany/count — authMiddleware reads the JWT), JWT
 * signed via signAccessToken (the permissions-keyset.test.ts pattern).
 */
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { AddressInfo } from 'node:net';
import { Role } from '@prisma/client';

vi.mock('../../src/db.js', () => ({
  prisma: {
    book: { findMany: vi.fn(), count: vi.fn() },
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

const findMany = vi.mocked(prisma.book.findMany);
const count = vi.mocked(prisma.book.count);

const rows = (n: number) =>
  Array.from({ length: n }, (_, i) => ({
    id: `b${i + 1}`,
    title: 'كتاب',
    author: 'مؤلف',
    category: 'prog',
  }));
let token: string;

beforeEach(async () => {
  vi.clearAllMocks();
  token = `Bearer ${signAccessToken('stu-1', Role.STUDENT, null)}`;
  findMany.mockResolvedValue(rows(3) as never);
  count.mockResolvedValue(9 as never);
});

const get = (query: string) =>
  fetch(`${baseUrl}/api/v1/library/books?${query}`, { headers: { authorization: token } }).then((r) =>
    r.json() as Promise<{ data: { id: string }[]; meta: Record<string, unknown> }>,
  );

describe('GET /library/books — keyset paging (additive, r444)', () => {
  it('without cursor: the offset window it always was — default limit 20, byte-identical contract', async () => {
    const body = await get('');
    expect(findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        skip: 0,
        take: 20,
        orderBy: [{ title: 'asc' }, { id: 'asc' }],
      }),
    );
    expect(body.data.map((r) => r.id)).toEqual(['b1', 'b2', 'b3']);
    expect(body.meta).toMatchObject({ page: 1, limit: 20, total: 9, totalPages: 1 });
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
    const body = await get('cursor=b9&limit=3');
    expect(findMany).toHaveBeenCalledWith(
      expect.objectContaining({ cursor: { id: 'b9' }, skip: 1, take: 4 }),
    );
    expect(body.data.map((r) => r.id)).toEqual(['b1', 'b2', 'b3']);
    expect(body.meta.nextCursor).toBe('b3');
  });

  it('the last page of a walk: lookahead absent → nextCursor null', async () => {
    findMany.mockResolvedValue(rows(2) as never); // fewer than limit+1
    const body = await get('cursor=b7&limit=3');
    expect(body.data.map((r) => r.id)).toEqual(['b1', 'b2']);
    expect(body.meta.nextCursor).toBeNull();
  });

  it('the category + q filters keep riding the cursor walk', async () => {
    await get('cursor=&category=prog&q=كتاب');
    expect(findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          category: 'prog',
          OR: [
            { title: { contains: 'كتاب', mode: 'insensitive' } },
            { author: { contains: 'كتاب', mode: 'insensitive' } },
          ],
        }),
        take: 21, // default limit 20 + the lookahead row
      }),
    );
  });
});