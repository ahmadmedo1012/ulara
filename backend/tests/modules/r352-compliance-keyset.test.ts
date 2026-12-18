/**
 * Backend unit test — optional keyset paging on the SIX compliance lists
 * (r352-compliance.routes.ts, the r444 offset→cursor slice; the r395 pattern —
 * this closes the r352 offset→cursor lane). Router-scoped authMiddleware +
 * requireInstitution (no capability gate on the lists); JWT via signAccessToken
 * WITH an institutionId, the r352-people pattern. Without ?cursor the window is
 * the offset page it always was (skip/take, same meta, no nextCursor); with it,
 * the walk is stable under new/removed rows. The id tiebreaker joins the
 * orderBy in both modes (all six browse by createdAt desc). The inspections
 * _count→findingCount projection survives the trimmed rows. Default limit 20.
 * (ownerId is a cuid field — a non-cuid value 400s before findMany, so the
 * filter-ride assertion uses the enum `status` on inspections instead.)
 */
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { AddressInfo } from 'node:net';
import { Role } from '@prisma/client';

vi.mock('../../src/db.js', () => ({
  prisma: {
    membership: { findFirst: vi.fn() },
    externalAccreditation: { findMany: vi.fn(), count: vi.fn() },
    operationalLicense: { findMany: vi.fn(), count: vi.fn() },
    regulatoryInspection: { findMany: vi.fn(), count: vi.fn() },
    complianceFinding: { findMany: vi.fn(), count: vi.fn() },
    internalSelfAssessment: { findMany: vi.fn(), count: vi.fn() },
    complianceEvidence: { findMany: vi.fn(), count: vi.fn() },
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
const accreditationFindMany = vi.mocked(prisma.externalAccreditation.findMany);
const licenseFindMany = vi.mocked(prisma.operationalLicense.findMany);
const inspectionFindMany = vi.mocked(prisma.regulatoryInspection.findMany);
const findingFindMany = vi.mocked(prisma.complianceFinding.findMany);
const assessmentFindMany = vi.mocked(prisma.internalSelfAssessment.findMany);
const evidenceFindMany = vi.mocked(prisma.complianceEvidence.findMany);

const accreditationRows = (n: number) =>
  Array.from({ length: n }, (_, i) => ({
    id: `a${i + 1}`,
    institutionId: 'inst-1',
    status: 'GRANTED',
    type: 'INSTITUTIONAL',
    createdAt: new Date(),
    authority: { id: 'auth-1', code: 'AU1', nameAr: 'جهة' },
    criteriaSet: { id: 'cs-1', code: 'CS', version: 'v1', nameAr: 'معايير' },
    orgUnit: { id: 'ou-1', nameAr: 'وحدة' },
    program: { id: 'p-1', code: 'PR1', nameAr: 'برنامج' },
  }));
const licenseRows = (n: number) =>
  Array.from({ length: n }, (_, i) => ({
    id: `lic${i + 1}`,
    institutionId: 'inst-1',
    status: 'ACTIVE',
    kind: 'TECHNICAL_LICENSE',
    createdAt: new Date(),
    authority: { id: 'auth-1', code: 'AU1', nameAr: 'جهة' },
    orgUnit: { id: 'ou-1', nameAr: 'وحدة' },
    program: { id: 'p-1', code: 'PR1', nameAr: 'برنامج' },
  }));
const inspectionRows = (n: number) =>
  Array.from({ length: n }, (_, i) => ({
    id: `ins${i + 1}`,
    institutionId: 'inst-1',
    status: 'COMPLETED',
    createdAt: new Date(),
    authority: { id: 'auth-1', code: 'AU1', nameAr: 'جهة' },
    orgUnit: { id: 'ou-1', nameAr: 'وحدة' },
    _count: { findings: 3 },
  }));
const findingRows = (n: number) =>
  Array.from({ length: n }, (_, i) => ({
    id: `f${i + 1}`,
    institutionId: 'inst-1',
    status: 'OPEN',
    severity: 'MAJOR',
    createdAt: new Date(),
    inspection: { id: 'ins-1', kind: 'MINISTRY', conductedAt: new Date() },
    externalAccreditation: { id: 'a-1', type: 'INSTITUTIONAL', status: 'GRANTED' },
    orgUnit: { id: 'ou-1', nameAr: 'وحدة' },
    program: { id: 'p-1', code: 'PR1', nameAr: 'برنامج' },
    correctiveActions: [],
  }));
const assessmentRows = (n: number) =>
  Array.from({ length: n }, (_, i) => ({
    id: `sa${i + 1}`,
    institutionId: 'inst-1',
    status: 'SUBMITTED',
    createdAt: new Date(),
    orgUnit: { id: 'ou-1', nameAr: 'وحدة' },
    criteriaSet: { id: 'cs-1', code: 'CS', version: 'v1', nameAr: 'معايير' },
  }));
const evidenceRows = (n: number) =>
  Array.from({ length: n }, (_, i) => ({
    id: `ev${i + 1}`,
    institutionId: 'inst-1',
    ownerType: 'ExternalAccreditation',
    createdAt: new Date(),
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
  accreditationFindMany.mockResolvedValue(accreditationRows(3) as never);
  vi.mocked(prisma.externalAccreditation.count).mockResolvedValue(9 as never);
  licenseFindMany.mockResolvedValue(licenseRows(3) as never);
  vi.mocked(prisma.operationalLicense.count).mockResolvedValue(9 as never);
  inspectionFindMany.mockResolvedValue(inspectionRows(3) as never);
  vi.mocked(prisma.regulatoryInspection.count).mockResolvedValue(9 as never);
  findingFindMany.mockResolvedValue(findingRows(3) as never);
  vi.mocked(prisma.complianceFinding.count).mockResolvedValue(9 as never);
  assessmentFindMany.mockResolvedValue(assessmentRows(3) as never);
  vi.mocked(prisma.internalSelfAssessment.count).mockResolvedValue(9 as never);
  evidenceFindMany.mockResolvedValue(evidenceRows(3) as never);
  vi.mocked(prisma.complianceEvidence.count).mockResolvedValue(9 as never);
});

const get = (path: string) =>
  fetch(`${baseUrl}${path}`, { headers: { authorization: token } }).then((r) =>
    r.json() as Promise<{ data: { id: string; findingCount?: number }[]; meta: Record<string, unknown> }>,
  );

describe('GET /compliance/accreditations — keyset paging (additive, r444)', () => {
  it('without cursor: the offset window it always was — default limit 20', async () => {
    const body = await get('/api/v1/compliance/accreditations');
    expect(accreditationFindMany).toHaveBeenCalledWith(
      expect.objectContaining({
        skip: 0,
        take: 20,
        orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
      }),
    );
    expect(body.data.map((r) => r.id)).toEqual(['a1', 'a2', 'a3']);
    expect(body.meta).toMatchObject({ page: 1, limit: 20, total: 9, totalPages: 1 });
    expect(body.meta.nextCursor).toBeUndefined();
  });

  it('cursor=<id> continues the walk; nextCursor = last row kept', async () => {
    accreditationFindMany.mockResolvedValue(accreditationRows(4) as never);
    const body = await get('/api/v1/compliance/accreditations?cursor=a9&limit=3');
    expect(accreditationFindMany).toHaveBeenCalledWith(
      expect.objectContaining({ cursor: { id: 'a9' }, skip: 1, take: 4 }),
    );
    expect(body.meta.nextCursor).toBe('a3');
  });
});

describe('GET /compliance/licenses — keyset paging (additive, r444)', () => {
  it('without cursor: the offset window it always was — default limit 20', async () => {
    const body = await get('/api/v1/compliance/licenses');
    expect(licenseFindMany).toHaveBeenCalledWith(
      expect.objectContaining({
        skip: 0,
        take: 20,
        orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
      }),
    );
    expect(body.data.map((r) => r.id)).toEqual(['lic1', 'lic2', 'lic3']);
    expect(body.meta).toMatchObject({ page: 1, limit: 20, total: 9, totalPages: 1 });
    expect(body.meta.nextCursor).toBeUndefined();
  });

  it('cursor=<id> continues the walk; nextCursor = last row kept', async () => {
    licenseFindMany.mockResolvedValue(licenseRows(4) as never);
    const body = await get('/api/v1/compliance/licenses?cursor=lic9&limit=3');
    expect(licenseFindMany).toHaveBeenCalledWith(
      expect.objectContaining({ cursor: { id: 'lic9' }, skip: 1, take: 4 }),
    );
    expect(body.meta.nextCursor).toBe('lic3');
  });
});

describe('GET /compliance/inspections — keyset paging (additive, r444)', () => {
  it('without cursor: the offset window it always was — default limit 20, _count projection survives', async () => {
    const body = await get('/api/v1/compliance/inspections');
    expect(inspectionFindMany).toHaveBeenCalledWith(
      expect.objectContaining({
        skip: 0,
        take: 20,
        orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
      }),
    );
    expect(body.data.map((r) => r.id)).toEqual(['ins1', 'ins2', 'ins3']);
    expect(body.data[0]!.findingCount).toBe(3); // the _count projection survived the trim
    expect(body.meta).toMatchObject({ page: 1, limit: 20, total: 9, totalPages: 1 });
    expect(body.meta.nextCursor).toBeUndefined();
  });

  it('cursor= (empty) starts a walk: limit+1 lookahead, no skip, no cursor seat', async () => {
    const body = await get('/api/v1/compliance/inspections?cursor=&limit=3');
    const call = inspectionFindMany.mock.calls[0]![0] as Record<string, unknown>;
    expect(call.take).toBe(4);
    expect(call.skip).toBeUndefined();
    expect(call.cursor).toBeUndefined();
    expect(body.meta).toMatchObject({ limit: 3, total: 9 });
  });

  it('cursor=<id> continues the walk; nextCursor = last row kept', async () => {
    inspectionFindMany.mockResolvedValue(inspectionRows(4) as never); // lookahead row present
    const body = await get('/api/v1/compliance/inspections?cursor=ins9&limit=3');
    expect(inspectionFindMany).toHaveBeenCalledWith(
      expect.objectContaining({ cursor: { id: 'ins9' }, skip: 1, take: 4 }),
    );
    expect(body.data.map((r) => r.id)).toEqual(['ins1', 'ins2', 'ins3']);
    expect(body.meta.nextCursor).toBe('ins3');
  });

  it('the status filter keeps riding the cursor walk', async () => {
    await get('/api/v1/compliance/inspections?cursor=&status=COMPLETED');
    expect(inspectionFindMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ status: 'COMPLETED' }),
        take: 21, // default limit 20 + the lookahead row
      }),
    );
  });
});

describe('GET /compliance/findings — keyset paging (additive, r444)', () => {
  it('without cursor: the offset window it always was — default limit 20', async () => {
    const body = await get('/api/v1/compliance/findings');
    expect(findingFindMany).toHaveBeenCalledWith(
      expect.objectContaining({
        skip: 0,
        take: 20,
        orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
      }),
    );
    expect(body.data.map((r) => r.id)).toEqual(['f1', 'f2', 'f3']);
    expect(body.meta).toMatchObject({ page: 1, limit: 20, total: 9, totalPages: 1 });
    expect(body.meta.nextCursor).toBeUndefined();
  });

  it('cursor=<id> continues the walk; nextCursor = last row kept', async () => {
    findingFindMany.mockResolvedValue(findingRows(4) as never);
    const body = await get('/api/v1/compliance/findings?cursor=f9&limit=3');
    expect(findingFindMany).toHaveBeenCalledWith(
      expect.objectContaining({ cursor: { id: 'f9' }, skip: 1, take: 4 }),
    );
    expect(body.meta.nextCursor).toBe('f3');
  });
});

describe('GET /compliance/self-assessments — keyset paging (additive, r444)', () => {
  it('without cursor: the offset window it always was — default limit 20', async () => {
    const body = await get('/api/v1/compliance/self-assessments');
    expect(assessmentFindMany).toHaveBeenCalledWith(
      expect.objectContaining({
        skip: 0,
        take: 20,
        orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
      }),
    );
    expect(body.data.map((r) => r.id)).toEqual(['sa1', 'sa2', 'sa3']);
    expect(body.meta).toMatchObject({ page: 1, limit: 20, total: 9, totalPages: 1 });
    expect(body.meta.nextCursor).toBeUndefined();
  });

  it('cursor=<id> continues the walk; nextCursor = last row kept', async () => {
    assessmentFindMany.mockResolvedValue(assessmentRows(4) as never);
    const body = await get('/api/v1/compliance/self-assessments?cursor=sa9&limit=3');
    expect(assessmentFindMany).toHaveBeenCalledWith(
      expect.objectContaining({ cursor: { id: 'sa9' }, skip: 1, take: 4 }),
    );
    expect(body.meta.nextCursor).toBe('sa3');
  });
});

describe('GET /compliance/evidence — keyset paging (additive, r444)', () => {
  it('without cursor: the offset window it always was — default limit 20', async () => {
    const body = await get('/api/v1/compliance/evidence');
    expect(evidenceFindMany).toHaveBeenCalledWith(
      expect.objectContaining({
        skip: 0,
        take: 20,
        orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
      }),
    );
    expect(body.data.map((r) => r.id)).toEqual(['ev1', 'ev2', 'ev3']);
    expect(body.meta).toMatchObject({ page: 1, limit: 20, total: 9, totalPages: 1 });
    expect(body.meta.nextCursor).toBeUndefined();
  });

  it('cursor=<id> continues the walk; nextCursor = last row kept', async () => {
    evidenceFindMany.mockResolvedValue(evidenceRows(4) as never);
    const body = await get('/api/v1/compliance/evidence?cursor=ev9&limit=3');
    expect(evidenceFindMany).toHaveBeenCalledWith(
      expect.objectContaining({ cursor: { id: 'ev9' }, skip: 1, take: 4 }),
    );
    expect(body.meta.nextCursor).toBe('ev3');
  });
});