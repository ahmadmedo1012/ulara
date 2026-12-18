/**
 * Backend unit test — optional keyset paging on the TWO council lists
 * (r352-councils.routes.ts, the r444 offset→cursor slice; the r395 pattern):
 *  GET /governance/councils — institution-gated browse (router-level
 *  authMiddleware + requireInstitution). Without ?cursor the window is the
 *  offset page it always was (skip/take, same meta, no nextCursor); with it,
 *  the walk is stable under new/removed councils. The id tiebreaker joins the
 *  orderBy in both modes (createdAt asc keeps the browse order). The
 *  type/status/q filters keep riding both modes. The _count→membershipCount/
 *  meetingCount projection stays intact on trimmed rows. Default limit 20.
 *  GET /governance/councils/:id/meetings — per-council meeting history,
 *  same additive contract; scheduledAt desc keeps the browse order with the
 *  id tiebreaker. requireCouncil's council.findUnique seat resolves the
 *  council (institution match) before the walk.
 *
 * DB-free: the REAL app on an ephemeral port, prisma mocked — requireInstitution's
 * membership.findFirst + council.findMany/count + council.findUnique
 * (requireCouncil) + councilMeeting.findMany/count. JWT signed via
 * signAccessToken WITH an institutionId, the r352-people-keyset pattern.
 */
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { AddressInfo } from 'node:net';
import { Role } from '@prisma/client';

vi.mock('../../src/db.js', () => ({
  prisma: {
    membership: { findFirst: vi.fn() },
    council: { findMany: vi.fn(), count: vi.fn(), findUnique: vi.fn() },
    councilMeeting: { findMany: vi.fn(), count: vi.fn() },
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
const councilFindMany = vi.mocked(prisma.council.findMany);
const councilCount = vi.mocked(prisma.council.count);
const councilFindUnique = vi.mocked(prisma.council.findUnique);
const meetingFindMany = vi.mocked(prisma.councilMeeting.findMany);
const meetingCount = vi.mocked(prisma.councilMeeting.count);

const councilRows = (n: number) =>
  Array.from({ length: n }, (_, i) => ({
    id: `co${i + 1}`,
    institutionId: 'inst-1',
    nameAr: 'مجلس',
    type: 'UNIVERSITY_COUNCIL',
    status: 'ACTIVE',
    createdAt: new Date(),
    _count: { memberships: 3, meetings: 2 },
  }));
const meetingRows = (n: number) =>
  Array.from({ length: n }, (_, i) => ({
    id: `m${i + 1}`,
    councilId: 'co-1',
    scheduledAt: new Date(),
    status: 'SCHEDULED',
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
  councilFindMany.mockResolvedValue(councilRows(3) as never);
  councilCount.mockResolvedValue(9 as never);
  councilFindUnique.mockResolvedValue({ id: 'co-1', institutionId: 'inst-1', status: 'ACTIVE', orgUnitId: null } as never);
  meetingFindMany.mockResolvedValue(meetingRows(3) as never);
  meetingCount.mockResolvedValue(9 as never);
});

const get = (path: string) =>
  fetch(`${baseUrl}${path}`, { headers: { authorization: token } }).then((r) =>
    r.json() as Promise<{ data: { id: string; membershipCount?: number }[]; meta: Record<string, unknown> }>,
  );

describe('GET /governance/councils — keyset paging (additive, r444)', () => {
  it('without cursor: the offset window it always was — default limit 20, byte-identical contract', async () => {
    const body = await get('/api/v1/governance/councils');
    expect(councilFindMany).toHaveBeenCalledWith(
      expect.objectContaining({
        skip: 0,
        take: 20,
        orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
      }),
    );
    expect(body.data.map((r) => r.id)).toEqual(['co1', 'co2', 'co3']);
    expect(body.data[0]!.membershipCount).toBe(3); // the _count projection survived the trim
    expect(body.meta).toMatchObject({ page: 1, limit: 20, total: 9, totalPages: 1 });
    expect(body.meta.nextCursor).toBeUndefined();
  });

  it('cursor= (empty) starts a walk: limit+1 lookahead, no skip, no cursor seat', async () => {
    const body = await get('/api/v1/governance/councils?cursor=&limit=3');
    const call = councilFindMany.mock.calls[0]![0] as Record<string, unknown>;
    expect(call.take).toBe(4);
    expect(call.skip).toBeUndefined();
    expect(call.cursor).toBeUndefined();
    expect(body.meta).toMatchObject({ limit: 3, total: 9 });
  });

  it('cursor=<id> continues the walk; nextCursor = last row kept', async () => {
    councilFindMany.mockResolvedValue(councilRows(4) as never); // lookahead row present
    const body = await get('/api/v1/governance/councils?cursor=co9&limit=3');
    expect(councilFindMany).toHaveBeenCalledWith(
      expect.objectContaining({ cursor: { id: 'co9' }, skip: 1, take: 4 }),
    );
    expect(body.data.map((r) => r.id)).toEqual(['co1', 'co2', 'co3']);
    expect(body.meta.nextCursor).toBe('co3');
  });

  it('the last page of a walk: lookahead absent → nextCursor null', async () => {
    councilFindMany.mockResolvedValue(councilRows(2) as never);
    const body = await get('/api/v1/governance/councils?cursor=co7&limit=3');
    expect(body.data.map((r) => r.id)).toEqual(['co1', 'co2']);
    expect(body.meta.nextCursor).toBeNull();
  });

  it('the type filter keeps riding the cursor walk', async () => {
    await get('/api/v1/governance/councils?cursor=&type=UNIVERSITY_COUNCIL');
    expect(councilFindMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ type: 'UNIVERSITY_COUNCIL' }),
        take: 21, // default limit 20 + the lookahead row
      }),
    );
  });
});

describe('GET /governance/councils/:id/meetings — keyset paging (additive, r444)', () => {
  it('without cursor: the offset window it always was — requireCouncil resolves first', async () => {
    const body = await get('/api/v1/governance/councils/co-1/meetings');
    expect(councilFindUnique).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: 'co-1' } }),
    );
    expect(meetingFindMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { councilId: 'co-1' },
        skip: 0,
        take: 20,
        orderBy: [{ scheduledAt: 'desc' }, { id: 'asc' }],
      }),
    );
    expect(body.data.map((r) => r.id)).toEqual(['m1', 'm2', 'm3']);
    expect(body.meta).toMatchObject({ page: 1, limit: 20, total: 9, totalPages: 1 });
    expect(body.meta.nextCursor).toBeUndefined();
  });

  it('cursor= (empty) starts a walk: limit+1 lookahead', async () => {
    const body = await get('/api/v1/governance/councils/co-1/meetings?cursor=&limit=3');
    const call = meetingFindMany.mock.calls[0]![0] as Record<string, unknown>;
    expect(call.take).toBe(4);
    expect(call.skip).toBeUndefined();
    expect(body.meta).toMatchObject({ limit: 3, total: 9 });
  });

  it('cursor=<id> continues the walk; nextCursor = last row kept', async () => {
    meetingFindMany.mockResolvedValue(meetingRows(4) as never); // lookahead row present
    const body = await get('/api/v1/governance/councils/co-1/meetings?cursor=m9&limit=3');
    expect(meetingFindMany).toHaveBeenCalledWith(
      expect.objectContaining({ cursor: { id: 'm9' }, skip: 1, take: 4 }),
    );
    expect(body.data.map((r) => r.id)).toEqual(['m1', 'm2', 'm3']);
    expect(body.meta.nextCursor).toBe('m3');
  });

  it('the last page of a walk: lookahead absent → nextCursor null', async () => {
    meetingFindMany.mockResolvedValue(meetingRows(2) as never);
    const body = await get('/api/v1/governance/councils/co-1/meetings?cursor=m7&limit=3');
    expect(body.data.map((r) => r.id)).toEqual(['m1', 'm2']);
    expect(body.meta.nextCursor).toBeNull();
  });
});
