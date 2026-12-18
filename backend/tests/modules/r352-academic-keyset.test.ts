/**
 * Backend unit test — optional keyset paging on the FIVE academic lists
 * (r352-academic.routes.ts, the r444 offset→cursor slice; the r395 pattern).
 * Router-scoped authMiddleware + requireInstitution (no capability gate on the
 * lists); JWT via signAccessToken WITH an institutionId, the r352-people pattern.
 * Without ?cursor the window is the offset page it always was (skip/take, same
 * meta, no nextCursor); with it, the walk is stable under new/removed rows.
 * The id tiebreaker joins the orderBy in both modes:
 *   programs/learners/credentials — createdAt desc
 *   program-enrollments — entryDate desc (browse order kept)
 *   training-placements — startsAt desc (browse order kept)
 * The programs _count→versionCount/enrollmentCount projection survives the
 * trimmed rows. Default limit stays 20. (programId/learnerProfileId/
 * studentProfileId/credentialTypeId/orgUnitId are cuid fields — a non-cuid
 * value 400s before findMany, so the filter-ride assertion uses the enum
 * `status` instead.)
 */
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { AddressInfo } from 'node:net';
import { Role } from '@prisma/client';

vi.mock('../../src/db.js', () => ({
  prisma: {
    membership: { findFirst: vi.fn() },
    program: { findMany: vi.fn(), count: vi.fn() },
    learnerProfile: { findMany: vi.fn(), count: vi.fn() },
    programEnrollment: { findMany: vi.fn(), count: vi.fn() },
    trainingPlacement: { findMany: vi.fn(), count: vi.fn() },
    awardedCredential: { findMany: vi.fn(), count: vi.fn() },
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
const programFindMany = vi.mocked(prisma.program.findMany);
const learnerFindMany = vi.mocked(prisma.learnerProfile.findMany);
const enrollmentFindMany = vi.mocked(prisma.programEnrollment.findMany);
const placementFindMany = vi.mocked(prisma.trainingPlacement.findMany);
const credentialFindMany = vi.mocked(prisma.awardedCredential.findMany);

const programRows = (n: number) =>
  Array.from({ length: n }, (_, i) => ({
    id: `p${i + 1}`,
    institutionId: 'inst-1',
    nameAr: 'برنامج',
    status: 'ACTIVE',
    createdAt: new Date(),
    credentialType: { id: 'ct-1', code: 'CT', nameAr: 'شهادة' },
    orgUnit: { id: 'ou-1', nameAr: 'وحدة', type: 'FACULTY' },
    _count: { versions: 2, enrollments: 5 },
  }));
const learnerRows = (n: number) =>
  Array.from({ length: n }, (_, i) => ({
    id: `l${i + 1}`,
    institutionId: 'inst-1',
    fullNameAr: 'متعلم',
    category: 'STUDENT',
    createdAt: new Date(),
    orgUnit: { id: 'ou-1', nameAr: 'وحدة', type: 'FACULTY' },
    user: { id: `u${i + 1}`, email: 'a@b.c', firstName: 'أ', lastName: 'ب' },
  }));
const enrollmentRows = (n: number) =>
  Array.from({ length: n }, (_, i) => ({
    id: `en${i + 1}`,
    institutionId: 'inst-1',
    status: 'ENROLLED',
    entryDate: new Date(),
    program: { id: 'p-1', code: 'PR1', nameAr: 'برنامج', kind: 'ACADEMIC' },
    programVersion: { id: 'pv-1', label: 'v1', status: 'ACTIVE' },
    learnerProfile: { id: 'l-1', learnerNumber: 'LN1', fullNameAr: 'متعلم', category: 'STUDENT' },
    studentProfile: { id: 'sp-1', universityId: 'U1', learnerCategory: 'STUDENT', user: { firstName: 'أ', lastName: 'ب' } },
  }));
const placementRows = (n: number) =>
  Array.from({ length: n }, (_, i) => ({
    id: `tp${i + 1}`,
    institutionId: 'inst-1',
    status: 'ACTIVE',
    startsAt: new Date(),
    learnerProfile: { id: 'l-1', learnerNumber: 'LN1', fullNameAr: 'متعلم', category: 'STUDENT' },
    programEnrollment: { id: 'en-1', programId: 'p-1', status: 'ENROLLED' },
    hostOrgUnit: { id: 'ou-1', nameAr: 'وحدة', type: 'FACULTY' },
    supervisorPerson: { id: 'sup-1', fullNameAr: 'مشرف' },
  }));
const credentialRows = (n: number) =>
  Array.from({ length: n }, (_, i) => ({
    id: `c${i + 1}`,
    institutionId: 'inst-1',
    status: 'AWARDED',
    createdAt: new Date(),
    credentialType: { id: 'ct-1', code: 'CT', nameAr: 'شهادة', level: 'BACHELOR', grantsProgression: false },
    program: { id: 'p-1', code: 'PR1', nameAr: 'برنامج' },
    learnerProfile: { id: 'l-1', learnerNumber: 'LN1', fullNameAr: 'متعلم', category: 'STUDENT' },
    studentProfile: { id: 'sp-1', universityId: 'U1', learnerCategory: 'STUDENT', user: { firstName: 'أ', lastName: 'ب' } },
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
  programFindMany.mockResolvedValue(programRows(3) as never);
  vi.mocked(prisma.program.count).mockResolvedValue(9 as never);
  learnerFindMany.mockResolvedValue(learnerRows(3) as never);
  vi.mocked(prisma.learnerProfile.count).mockResolvedValue(9 as never);
  enrollmentFindMany.mockResolvedValue(enrollmentRows(3) as never);
  vi.mocked(prisma.programEnrollment.count).mockResolvedValue(9 as never);
  placementFindMany.mockResolvedValue(placementRows(3) as never);
  vi.mocked(prisma.trainingPlacement.count).mockResolvedValue(9 as never);
  credentialFindMany.mockResolvedValue(credentialRows(3) as never);
  vi.mocked(prisma.awardedCredential.count).mockResolvedValue(9 as never);
});

const get = (path: string) =>
  fetch(`${baseUrl}${path}`, { headers: { authorization: token } }).then((r) =>
    r.json() as Promise<{ data: { id: string; versionCount?: number; enrollmentCount?: number }[]; meta: Record<string, unknown> }>,
  );

describe('GET /academic/programs — keyset paging (additive, r444)', () => {
  it('without cursor: the offset window it always was — default limit 20, byte-identical contract', async () => {
    const body = await get('/api/v1/academic/programs');
    expect(programFindMany).toHaveBeenCalledWith(
      expect.objectContaining({
        skip: 0,
        take: 20,
        orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
      }),
    );
    expect(body.data.map((r) => r.id)).toEqual(['p1', 'p2', 'p3']);
    expect(body.data[0]!.versionCount).toBe(2); // the _count projection survived the trim
    expect(body.data[0]!.enrollmentCount).toBe(5);
    expect(body.meta).toMatchObject({ page: 1, limit: 20, total: 9, totalPages: 1 });
    expect(body.meta.nextCursor).toBeUndefined();
  });

  it('cursor= (empty) starts a walk: limit+1 lookahead, no skip, no cursor seat', async () => {
    const body = await get('/api/v1/academic/programs?cursor=&limit=3');
    const call = programFindMany.mock.calls[0]![0] as Record<string, unknown>;
    expect(call.take).toBe(4);
    expect(call.skip).toBeUndefined();
    expect(call.cursor).toBeUndefined();
    expect(body.meta).toMatchObject({ limit: 3, total: 9 });
  });

  it('cursor=<id> continues the walk; nextCursor = last row kept', async () => {
    programFindMany.mockResolvedValue(programRows(4) as never); // lookahead row present
    const body = await get('/api/v1/academic/programs?cursor=p9&limit=3');
    expect(programFindMany).toHaveBeenCalledWith(
      expect.objectContaining({ cursor: { id: 'p9' }, skip: 1, take: 4 }),
    );
    expect(body.data.map((r) => r.id)).toEqual(['p1', 'p2', 'p3']);
    expect(body.meta.nextCursor).toBe('p3');
  });

  it('the status filter keeps riding the cursor walk', async () => {
    await get('/api/v1/academic/programs?cursor=&status=ACTIVE');
    expect(programFindMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ status: 'ACTIVE' }),
        take: 21, // default limit 20 + the lookahead row
      }),
    );
  });
});

describe('GET /academic/learners — keyset paging (additive, r444)', () => {
  it('without cursor: the offset window it always was — default limit 20', async () => {
    const body = await get('/api/v1/academic/learners');
    expect(learnerFindMany).toHaveBeenCalledWith(
      expect.objectContaining({
        skip: 0,
        take: 20,
        orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
      }),
    );
    expect(body.data.map((r) => r.id)).toEqual(['l1', 'l2', 'l3']);
    expect(body.meta).toMatchObject({ page: 1, limit: 20, total: 9, totalPages: 1 });
    expect(body.meta.nextCursor).toBeUndefined();
  });

  it('cursor=<id> continues the walk; nextCursor = last row kept', async () => {
    learnerFindMany.mockResolvedValue(learnerRows(4) as never);
    const body = await get('/api/v1/academic/learners?cursor=l9&limit=3');
    expect(learnerFindMany).toHaveBeenCalledWith(
      expect.objectContaining({ cursor: { id: 'l9' }, skip: 1, take: 4 }),
    );
    expect(body.meta.nextCursor).toBe('l3');
  });
});

describe('GET /academic/program-enrollments — keyset paging (additive, r444)', () => {
  it('without cursor: the offset window it always was — entryDate desc browse order + id tiebreaker', async () => {
    const body = await get('/api/v1/academic/program-enrollments');
    expect(enrollmentFindMany).toHaveBeenCalledWith(
      expect.objectContaining({
        skip: 0,
        take: 20,
        orderBy: [{ entryDate: 'desc' }, { id: 'asc' }],
      }),
    );
    expect(body.data.map((r) => r.id)).toEqual(['en1', 'en2', 'en3']);
    expect(body.meta).toMatchObject({ page: 1, limit: 20, total: 9, totalPages: 1 });
    expect(body.meta.nextCursor).toBeUndefined();
  });

  it('cursor=<id> continues the walk; nextCursor = last row kept', async () => {
    enrollmentFindMany.mockResolvedValue(enrollmentRows(4) as never);
    const body = await get('/api/v1/academic/program-enrollments?cursor=en9&limit=3');
    expect(enrollmentFindMany).toHaveBeenCalledWith(
      expect.objectContaining({ cursor: { id: 'en9' }, skip: 1, take: 4 }),
    );
    expect(body.meta.nextCursor).toBe('en3');
  });
});

describe('GET /academic/training-placements — keyset paging (additive, r444)', () => {
  it('without cursor: the offset window it always was — startsAt desc browse order + id tiebreaker', async () => {
    const body = await get('/api/v1/academic/training-placements');
    expect(placementFindMany).toHaveBeenCalledWith(
      expect.objectContaining({
        skip: 0,
        take: 20,
        orderBy: [{ startsAt: 'desc' }, { id: 'asc' }],
      }),
    );
    expect(body.data.map((r) => r.id)).toEqual(['tp1', 'tp2', 'tp3']);
    expect(body.meta).toMatchObject({ page: 1, limit: 20, total: 9, totalPages: 1 });
    expect(body.meta.nextCursor).toBeUndefined();
  });

  it('cursor=<id> continues the walk; nextCursor = last row kept', async () => {
    placementFindMany.mockResolvedValue(placementRows(4) as never);
    const body = await get('/api/v1/academic/training-placements?cursor=tp9&limit=3');
    expect(placementFindMany).toHaveBeenCalledWith(
      expect.objectContaining({ cursor: { id: 'tp9' }, skip: 1, take: 4 }),
    );
    expect(body.meta.nextCursor).toBe('tp3');
  });
});

describe('GET /academic/credentials — keyset paging (additive, r444)', () => {
  it('without cursor: the offset window it always was — default limit 20', async () => {
    const body = await get('/api/v1/academic/credentials');
    expect(credentialFindMany).toHaveBeenCalledWith(
      expect.objectContaining({
        skip: 0,
        take: 20,
        orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
      }),
    );
    expect(body.data.map((r) => r.id)).toEqual(['c1', 'c2', 'c3']);
    expect(body.meta).toMatchObject({ page: 1, limit: 20, total: 9, totalPages: 1 });
    expect(body.meta.nextCursor).toBeUndefined();
  });

  it('cursor=<id> continues the walk; nextCursor = last row kept', async () => {
    credentialFindMany.mockResolvedValue(credentialRows(4) as never);
    const body = await get('/api/v1/academic/credentials?cursor=c9&limit=3');
    expect(credentialFindMany).toHaveBeenCalledWith(
      expect.objectContaining({ cursor: { id: 'c9' }, skip: 1, take: 4 }),
    );
    expect(body.meta.nextCursor).toBe('c3');
  });
});