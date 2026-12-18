/**
 * Backend unit test — optional keyset paging on the TWO research lists
 * (r352-research.routes.ts, the r444 offset→cursor slice; the r395 pattern):
 *  GET /research-projects — institution-gated browse (router-scoped
 *  authMiddleware + requireInstitution on ['/research-projects','/research-outputs']).
 *  Without ?cursor the window is the offset page it always was (skip/take, same
 *  meta, no nextCursor); with it, the walk is stable under new/removed projects.
 *  The id tiebreaker joins the orderBy in both modes (createdAt desc keeps the
 *  browse order). The status/q filters keep riding both modes. The _count →
 *  memberCount/outputCount projection survives the trimmed rows. Default limit 20.
 *  GET /research-outputs — same additive contract; createdAt desc + id tiebreaker;
 *  the projectId/type/q filters keep riding both modes.
 *
 * DB-free: the REAL app on an ephemeral port, prisma mocked — requireInstitution's
 * membership.findFirst + researchProject.findMany/count + researchOutput.findMany/
 * count. JWT signed via signAccessToken WITH an institutionId, the r352-people
 * pattern. (projectId is a cuid field — a non-cuid value 400s before findMany, so
 * the outputs filter test uses the enum `type` to avoid that trap.)
 */
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { AddressInfo } from 'node:net';
import { Role } from '@prisma/client';

vi.mock('../../src/db.js', () => ({
  prisma: {
    membership: { findFirst: vi.fn() },
    researchProject: { findMany: vi.fn(), count: vi.fn() },
    researchOutput: { findMany: vi.fn(), count: vi.fn() },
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
const projectFindMany = vi.mocked(prisma.researchProject.findMany);
const projectCount = vi.mocked(prisma.researchProject.count);
const outputFindMany = vi.mocked(prisma.researchOutput.findMany);
const outputCount = vi.mocked(prisma.researchOutput.count);

const projectRows = (n: number) =>
  Array.from({ length: n }, (_, i) => ({
    id: `rp${i + 1}`,
    institutionId: 'inst-1',
    titleAr: 'مشروع',
    status: 'ACTIVE',
    createdAt: new Date(),
    orgUnit: { id: 'ou-1', nameAr: 'وحدة', type: 'FACULTY' },
    principalInvestigator: { id: 'p1', fullNameAr: 'أ' },
    _count: { members: 3, outputs: 2 },
  }));
const outputRows = (n: number) =>
  Array.from({ length: n }, (_, i) => ({
    id: `ro${i + 1}`,
    institutionId: 'inst-1',
    title: 'مخرج',
    type: 'PUBLICATION',
    createdAt: new Date(),
    project: { id: 'rp-1', titleAr: 'مشروع', code: 'RP1' },
    person: { id: 'p1', fullNameAr: 'أ' },
    researchPaper: { id: 'paper-1', title: 'ورقة', status: 'PUBLISHED' },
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
  projectFindMany.mockResolvedValue(projectRows(3) as never);
  projectCount.mockResolvedValue(9 as never);
  outputFindMany.mockResolvedValue(outputRows(3) as never);
  outputCount.mockResolvedValue(9 as never);
});

const get = (path: string) =>
  fetch(`${baseUrl}${path}`, { headers: { authorization: token } }).then((r) =>
    r.json() as Promise<{ data: { id: string; memberCount?: number }[]; meta: Record<string, unknown> }>,
  );

describe('GET /research-projects — keyset paging (additive, r444)', () => {
  it('without cursor: the offset window it always was — default limit 20, byte-identical contract', async () => {
    const body = await get('/api/v1/research-projects');
    expect(projectFindMany).toHaveBeenCalledWith(
      expect.objectContaining({
        skip: 0,
        take: 20,
        orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
      }),
    );
    expect(body.data.map((r) => r.id)).toEqual(['rp1', 'rp2', 'rp3']);
    expect(body.data[0]!.memberCount).toBe(3); // the _count projection survived the trim
    expect(body.meta).toMatchObject({ page: 1, limit: 20, total: 9, totalPages: 1 });
    expect(body.meta.nextCursor).toBeUndefined();
  });

  it('cursor= (empty) starts a walk: limit+1 lookahead, no skip, no cursor seat', async () => {
    const body = await get('/api/v1/research-projects?cursor=&limit=3');
    const call = projectFindMany.mock.calls[0]![0] as Record<string, unknown>;
    expect(call.take).toBe(4);
    expect(call.skip).toBeUndefined();
    expect(call.cursor).toBeUndefined();
    expect(body.meta).toMatchObject({ limit: 3, total: 9 });
  });

  it('cursor=<id> continues the walk; nextCursor = last row kept', async () => {
    projectFindMany.mockResolvedValue(projectRows(4) as never); // lookahead row present
    const body = await get('/api/v1/research-projects?cursor=rp9&limit=3');
    expect(projectFindMany).toHaveBeenCalledWith(
      expect.objectContaining({ cursor: { id: 'rp9' }, skip: 1, take: 4 }),
    );
    expect(body.data.map((r) => r.id)).toEqual(['rp1', 'rp2', 'rp3']);
    expect(body.meta.nextCursor).toBe('rp3');
  });

  it('the last page of a walk: lookahead absent → nextCursor null', async () => {
    projectFindMany.mockResolvedValue(projectRows(2) as never);
    const body = await get('/api/v1/research-projects?cursor=rp7&limit=3');
    expect(body.data.map((r) => r.id)).toEqual(['rp1', 'rp2']);
    expect(body.meta.nextCursor).toBeNull();
  });

  it('the status filter keeps riding the cursor walk', async () => {
    await get('/api/v1/research-projects?cursor=&status=ACTIVE');
    expect(projectFindMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ status: 'ACTIVE' }),
        take: 21, // default limit 20 + the lookahead row
      }),
    );
  });
});

describe('GET /research-outputs — keyset paging (additive, r444)', () => {
  it('without cursor: the offset window it always was — default limit 20', async () => {
    const body = await get('/api/v1/research-outputs');
    expect(outputFindMany).toHaveBeenCalledWith(
      expect.objectContaining({
        skip: 0,
        take: 20,
        orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
      }),
    );
    expect(body.data.map((r) => r.id)).toEqual(['ro1', 'ro2', 'ro3']);
    expect(body.meta).toMatchObject({ page: 1, limit: 20, total: 9, totalPages: 1 });
    expect(body.meta.nextCursor).toBeUndefined();
  });

  it('cursor= (empty) starts a walk: limit+1 lookahead', async () => {
    const body = await get('/api/v1/research-outputs?cursor=&limit=3');
    const call = outputFindMany.mock.calls[0]![0] as Record<string, unknown>;
    expect(call.take).toBe(4);
    expect(call.skip).toBeUndefined();
    expect(body.meta).toMatchObject({ limit: 3, total: 9 });
  });

  it('cursor=<id> continues the walk; nextCursor = last row kept', async () => {
    outputFindMany.mockResolvedValue(outputRows(4) as never); // lookahead row present
    const body = await get('/api/v1/research-outputs?cursor=ro9&limit=3');
    expect(outputFindMany).toHaveBeenCalledWith(
      expect.objectContaining({ cursor: { id: 'ro9' }, skip: 1, take: 4 }),
    );
    expect(body.data.map((r) => r.id)).toEqual(['ro1', 'ro2', 'ro3']);
    expect(body.meta.nextCursor).toBe('ro3');
  });

  it('the type filter keeps riding the cursor walk', async () => {
    await get('/api/v1/research-outputs?cursor=&type=PUBLICATION');
    expect(outputFindMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ type: 'PUBLICATION' }),
        take: 21, // default limit 20 + the lookahead row
      }),
    );
  });
});
