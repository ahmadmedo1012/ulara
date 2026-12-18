/**
 * Backend unit test — optional keyset paging on GET /admin/courses
 * (catalog.routes.ts, the r444 offset→cursor slice; the r395 pattern). OWNER
 * caller (requireRole ADMIN/OWNER; platform-wide, so resolveCallerInstitutionScope
 * is NOT consulted and the institution.findMany slug lookup only fires when
 * ?institutionSlug= is passed): without ?cursor the window is the offset page it
 * always was (skip/take, same meta, no nextCursor); ?cursor= (empty) starts a walk,
 * ?cursor=<id> continues it, `meta.nextCursor` appears only in cursor mode. The id
 * tiebreaker joins the orderBy in both modes (code asc keeps the browse order). The
 * facultyId + q + institutionSlug filters keep riding both modes. The per-course
 * offering-total aggregation is bounded by the TRIMMED page (paged.rows). Default
 * limit stays 20 (the shared cap is 100).
 *
 * DB-free: the REAL app on an ephemeral port, prisma mocked (the seats are the
 * route's course.findMany/count + courseOffering.findMany + institution.findMany
 * for the slug — authMiddleware reads the JWT), JWT via signAccessToken (the
 * permissions-keyset.test.ts pattern).
 */
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { AddressInfo } from 'node:net';
import { Role } from '@prisma/client';

vi.mock('../../src/db.js', () => ({
  prisma: {
    course: { findMany: vi.fn(), count: vi.fn() },
    courseOffering: { findMany: vi.fn() },
    institution: { findMany: vi.fn() },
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

const findMany = vi.mocked(prisma.course.findMany);
const count = vi.mocked(prisma.course.count);
const offeringFindMany = vi.mocked(prisma.courseOffering.findMany);
const instFindMany = vi.mocked(prisma.institution.findMany);

const rows = (n: number) =>
  Array.from({ length: n }, (_, i) => ({
    id: `c${i + 1}`,
    code: `CS${100 + i}`,
    name: 'مقرر',
    credits: 3,
    themeColor: '#123456',
    department: { id: 'dep-1', name: 'قسم', faculty: { name: 'كلية', iconEmoji: '🎓' } },
    _count: { offerings: 2, concepts: 5 },
    offerings: [
      { id: `o${i + 1}`, term: '2026-FALL', _count: { enrollments: 10, lectures: 4 }, teacher: { firstName: 'أ', lastName: 'ب' } },
    ],
  }));
let token: string;

beforeEach(async () => {
  vi.clearAllMocks();
  token = `Bearer ${signAccessToken('owner-1', Role.OWNER, null)}`;
  findMany.mockResolvedValue(rows(3) as never);
  count.mockResolvedValue(9 as never);
  offeringFindMany.mockResolvedValue([] as never);
  instFindMany.mockResolvedValue([] as never);
});

const get = (query: string) =>
  fetch(`${baseUrl}/api/v1/admin/courses?${query}`, { headers: { authorization: token } }).then((r) =>
    r.json() as Promise<{ data: { id: string }[]; meta: Record<string, unknown> }>,
  );

describe('GET /admin/courses — keyset paging (additive, r444)', () => {
  it('without cursor: the offset window it always was — default limit 20, byte-identical contract', async () => {
    const body = await get('');
    expect(findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        skip: 0,
        take: 20,
        orderBy: [{ code: 'asc' }, { id: 'asc' }],
      }),
    );
    expect(body.data.map((r) => r.id)).toEqual(['c1', 'c2', 'c3']);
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
    const body = await get('cursor=c9&limit=3');
    expect(findMany).toHaveBeenCalledWith(
      expect.objectContaining({ cursor: { id: 'c9' }, skip: 1, take: 4 }),
    );
    expect(body.data.map((r) => r.id)).toEqual(['c1', 'c2', 'c3']);
    expect(body.meta.nextCursor).toBe('c3');
  });

  it('the last page of a walk: lookahead absent → nextCursor null', async () => {
    findMany.mockResolvedValue(rows(2) as never); // fewer than limit+1
    const body = await get('cursor=c7&limit=3');
    expect(body.data.map((r) => r.id)).toEqual(['c1', 'c2']);
    expect(body.meta.nextCursor).toBeNull();
  });

  it('the facultyId + q filters keep riding the cursor walk', async () => {
    await get('cursor=&q=مقرر');
    expect(findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          OR: [
            { code: { contains: 'مقرر', mode: 'insensitive' } },
            { name: { contains: 'مقرر', mode: 'insensitive' } },
          ],
        }),
        take: 21, // default limit 20 + the lookahead row
      }),
    );
  });

  it('the institutionSlug filter resolves the slug set and rides the cursor walk', async () => {
    instFindMany.mockResolvedValue([{ id: 'inst-1' }] as never);
    await get('cursor=&institutionSlug=uni');
    expect(instFindMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { slug: 'uni', status: 'ACTIVE' } }),
    );
    expect(findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ institutionId: { in: ['inst-1'] } }),
        take: 21,
      }),
    );
  });
});