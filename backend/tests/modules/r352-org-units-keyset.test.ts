/**
 * Backend unit test — optional keyset paging on GET /institutional/org-units
 * (r352-org-units.routes.ts, the r444 offset→cursor slice; the r395 pattern). Any
 * authenticated caller holding an institution context (router-level authMiddleware +
 * requireInstitution; no role/capability gate on the list): without ?cursor the window
 * is the offset page it always was (skip/take, same meta, no nextCursor); ?cursor=
 * (empty) starts a walk, ?cursor=<id> continues it, `meta.nextCursor` appears only in
 * cursor mode. The browse order is sortOrder asc + nameAr asc; the id tiebreaker is
 * the THIRD seat making the cursor position deterministic (sortOrder/nameAr can tie).
 * The type/status/parentId/q filters keep riding both modes. Default limit stays 20.
 *
 * DB-free: the REAL app on an ephemeral port, prisma mocked — requireInstitution's
 * membership.findFirst (a valid ACTIVE membership of an ACTIVE institution) + the
 * route's organizationalUnit.findMany/count. JWT signed via signAccessToken WITH an
 * institutionId, the r352-people-keyset pattern.
 */
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { AddressInfo } from 'node:net';
import { Role } from '@prisma/client';

vi.mock('../../src/db.js', () => ({
  prisma: {
    membership: { findFirst: vi.fn() },
    organizationalUnit: { findMany: vi.fn(), count: vi.fn() },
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

const membershipFindFirst = vi.mocked(prisma.membership.findFirst);
const findMany = vi.mocked(prisma.organizationalUnit.findMany);
const count = vi.mocked(prisma.organizationalUnit.count);

const rows = (n: number) =>
  Array.from({ length: n }, (_, i) => ({
    id: `u${i + 1}`,
    institutionId: 'inst-1',
    nameAr: 'وحدة',
    nameEn: 'Unit',
    type: 'FACULTY',
    code: `U${i + 1}`,
    sortOrder: i + 1,
    status: 'ACTIVE',
    parentId: null,
  }));
let token: string;

beforeEach(async () => {
  vi.clearAllMocks();
  membershipFindFirst.mockResolvedValue({
    id: 'mem-1',
    userId: 'admin-1',
    institutionId: 'inst-1',
    role: Role.ADMIN,
    isActive: true,
    institution: { id: 'inst-1', name: 'جامعة', nameEn: 'University', slug: 'uni', status: 'ACTIVE' },
    studentProfiles: [],
    teacherProfiles: [],
  } as never);
  token = `Bearer ${signAccessToken('admin-1', Role.ADMIN, 'inst-1')}`;
  findMany.mockResolvedValue(rows(3) as never);
  count.mockResolvedValue(9 as never);
});

const get = (query: string) =>
  fetch(`${baseUrl}/api/v1/institutional/org-units?${query}`, { headers: { authorization: token } }).then((r) =>
    r.json() as Promise<{ data: { id: string }[]; meta: Record<string, unknown> }>,
  );

describe('GET /institutional/org-units — keyset paging (additive, r444)', () => {
  it('without cursor: the offset window it always was — default limit 20, byte-identical contract', async () => {
    const body = await get('');
    expect(findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        skip: 0,
        take: 20,
        orderBy: [{ sortOrder: 'asc' }, { nameAr: 'asc' }, { id: 'asc' }],
      }),
    );
    expect(body.data.map((r) => r.id)).toEqual(['u1', 'u2', 'u3']);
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

  it('the type + q filters keep riding the cursor walk', async () => {
    await get('cursor=&type=FACULTY&q=وحدة');
    expect(findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          type: 'FACULTY',
          OR: [
            { nameAr: { contains: 'وحدة' } },
            { nameEn: { contains: 'وحدة' } },
            { code: { contains: 'وحدة' } },
          ],
        }),
        take: 21, // default limit 20 + the lookahead row
      }),
    );
  });
});
