/**
 * Backend unit test — optional keyset paging on the FIVE operations lists
 * (r352-operations.routes.ts, the r444 offset→cursor slice; the r395 pattern).
 * Router-scoped authMiddleware + requireInstitution (no capability gate on the
 * lists); JWT via signAccessToken WITH an institutionId, the r352-people pattern.
 * Without ?cursor the window is the offset page it always was (skip/take, same
 * meta, no nextCursor); with it, the walk is stable under new/removed rows.
 * The id tiebreaker joins the orderBy in both modes:
 *   facilities/equipment/work-orders — createdAt desc
 *   reservations — startsAt desc (browse order kept)
 *   safety-incidents — occurredAt desc (browse order kept)
 * The facilities _count→equipmentCount/reservationCount projection survives the
 * trimmed rows. Default limit stays 20. (equipmentId/facilityId are cuid fields
 * — a non-cuid value 400s before findMany, so filter-ride assertions use the
 * enum status instead.)
 */
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { AddressInfo } from 'node:net';
import { Role } from '@prisma/client';

vi.mock('../../src/db.js', () => ({
  prisma: {
    membership: { findFirst: vi.fn() },
    facility: { findMany: vi.fn(), count: vi.fn() },
    equipment: { findMany: vi.fn(), count: vi.fn() },
    maintenanceWorkOrder: { findMany: vi.fn(), count: vi.fn() },
    facilityReservation: { findMany: vi.fn(), count: vi.fn() },
    safetyIncident: { findMany: vi.fn(), count: vi.fn() },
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
const facilityFindMany = vi.mocked(prisma.facility.findMany);
const facilityCount = vi.mocked(prisma.facility.count);
const equipmentFindMany = vi.mocked(prisma.equipment.findMany);
const workOrderFindMany = vi.mocked(prisma.maintenanceWorkOrder.findMany);
const reservationFindMany = vi.mocked(prisma.facilityReservation.findMany);
const incidentFindMany = vi.mocked(prisma.safetyIncident.findMany);

const facilityRows = (n: number) =>
  Array.from({ length: n }, (_, i) => ({
    id: `f${i + 1}`,
    institutionId: 'inst-1',
    nameAr: 'مبنى',
    status: 'ACTIVE',
    createdAt: new Date(),
    orgUnit: { id: 'ou-1', nameAr: 'وحدة', type: 'FACULTY' },
    _count: { equipment: 4, reservations: 2 },
  }));
const equipmentRows = (n: number) =>
  Array.from({ length: n }, (_, i) => ({
    id: `e${i + 1}`,
    institutionId: 'inst-1',
    nameAr: 'جهاز',
    status: 'ACTIVE',
    createdAt: new Date(),
    facility: { id: 'f-1', nameAr: 'مبنى', type: 'LAB' },
    orgUnit: { id: 'ou-1', nameAr: 'وحدة', type: 'FACULTY' },
    responsiblePerson: { id: 'p1', fullNameAr: 'أ' },
    _count: { programLinks: 1, workOrders: 3 },
  }));
const workOrderRows = (n: number) =>
  Array.from({ length: n }, (_, i) => ({
    id: `w${i + 1}`,
    institutionId: 'inst-1',
    status: 'OPEN',
    createdAt: new Date(),
    facility: { id: 'f-1', nameAr: 'مبنى' },
    equipment: { id: 'e-1', nameAr: 'جهاز', code: 'EQ1' },
    assignedPerson: { id: 'p1', fullNameAr: 'أ' },
  }));
const reservationRows = (n: number) =>
  Array.from({ length: n }, (_, i) => ({
    id: `r${i + 1}`,
    institutionId: 'inst-1',
    status: 'CONFIRMED',
    startsAt: new Date(),
    facility: { id: 'f-1', nameAr: 'مبنى', type: 'LAB' },
  }));
const incidentRows = (n: number) =>
  Array.from({ length: n }, (_, i) => ({
    id: `s${i + 1}`,
    institutionId: 'inst-1',
    status: 'OPEN',
    occurredAt: new Date(),
    facility: { id: 'f-1', nameAr: 'مبنى' },
    equipment: { id: 'e-1', nameAr: 'جهاز', code: 'EQ1' },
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
  facilityFindMany.mockResolvedValue(facilityRows(3) as never);
  facilityCount.mockResolvedValue(9 as never);
  equipmentFindMany.mockResolvedValue(equipmentRows(3) as never);
  vi.mocked(prisma.equipment.count).mockResolvedValue(9 as never);
  workOrderFindMany.mockResolvedValue(workOrderRows(3) as never);
  vi.mocked(prisma.maintenanceWorkOrder.count).mockResolvedValue(9 as never);
  reservationFindMany.mockResolvedValue(reservationRows(3) as never);
  vi.mocked(prisma.facilityReservation.count).mockResolvedValue(9 as never);
  incidentFindMany.mockResolvedValue(incidentRows(3) as never);
  vi.mocked(prisma.safetyIncident.count).mockResolvedValue(9 as never);
});

const get = (path: string) =>
  fetch(`${baseUrl}${path}`, { headers: { authorization: token } }).then((r) =>
    r.json() as Promise<{ data: { id: string; equipmentCount?: number; reservationCount?: number }[]; meta: Record<string, unknown> }>,
  );

describe('GET /operations/facilities — keyset paging (additive, r444)', () => {
  it('without cursor: the offset window it always was — default limit 20, byte-identical contract', async () => {
    const body = await get('/api/v1/operations/facilities');
    expect(facilityFindMany).toHaveBeenCalledWith(
      expect.objectContaining({
        skip: 0,
        take: 20,
        orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
      }),
    );
    expect(body.data.map((r) => r.id)).toEqual(['f1', 'f2', 'f3']);
    expect(body.data[0]!.equipmentCount).toBe(4); // the _count projection survived the trim
    expect(body.data[0]!.reservationCount).toBe(2);
    expect(body.meta).toMatchObject({ page: 1, limit: 20, total: 9, totalPages: 1 });
    expect(body.meta.nextCursor).toBeUndefined();
  });

  it('cursor= (empty) starts a walk: limit+1 lookahead, no skip, no cursor seat', async () => {
    const body = await get('/api/v1/operations/facilities?cursor=&limit=3');
    const call = facilityFindMany.mock.calls[0]![0] as Record<string, unknown>;
    expect(call.take).toBe(4);
    expect(call.skip).toBeUndefined();
    expect(call.cursor).toBeUndefined();
    expect(body.meta).toMatchObject({ limit: 3, total: 9 });
  });

  it('cursor=<id> continues the walk; nextCursor = last row kept', async () => {
    facilityFindMany.mockResolvedValue(facilityRows(4) as never); // lookahead row present
    const body = await get('/api/v1/operations/facilities?cursor=f9&limit=3');
    expect(facilityFindMany).toHaveBeenCalledWith(
      expect.objectContaining({ cursor: { id: 'f9' }, skip: 1, take: 4 }),
    );
    expect(body.data.map((r) => r.id)).toEqual(['f1', 'f2', 'f3']);
    expect(body.meta.nextCursor).toBe('f3');
  });

  it('the status filter keeps riding the cursor walk', async () => {
    await get('/api/v1/operations/facilities?cursor=&status=ACTIVE');
    expect(facilityFindMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ status: 'ACTIVE' }),
        take: 21, // default limit 20 + the lookahead row
      }),
    );
  });
});

describe('GET /operations/equipment — keyset paging (additive, r444)', () => {
  it('without cursor: the offset window it always was — default limit 20', async () => {
    const body = await get('/api/v1/operations/equipment');
    expect(equipmentFindMany).toHaveBeenCalledWith(
      expect.objectContaining({
        skip: 0,
        take: 20,
        orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
      }),
    );
    expect(body.data.map((r) => r.id)).toEqual(['e1', 'e2', 'e3']);
    expect(body.meta).toMatchObject({ page: 1, limit: 20, total: 9, totalPages: 1 });
    expect(body.meta.nextCursor).toBeUndefined();
  });

  it('cursor=<id> continues the walk; nextCursor = last row kept', async () => {
    equipmentFindMany.mockResolvedValue(equipmentRows(4) as never);
    const body = await get('/api/v1/operations/equipment?cursor=e9&limit=3');
    expect(equipmentFindMany).toHaveBeenCalledWith(
      expect.objectContaining({ cursor: { id: 'e9' }, skip: 1, take: 4 }),
    );
    expect(body.meta.nextCursor).toBe('e3');
  });
});

describe('GET /operations/work-orders — keyset paging (additive, r444)', () => {
  it('without cursor: the offset window it always was — default limit 20', async () => {
    const body = await get('/api/v1/operations/work-orders');
    expect(workOrderFindMany).toHaveBeenCalledWith(
      expect.objectContaining({
        skip: 0,
        take: 20,
        orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
      }),
    );
    expect(body.data.map((r) => r.id)).toEqual(['w1', 'w2', 'w3']);
    expect(body.meta).toMatchObject({ page: 1, limit: 20, total: 9, totalPages: 1 });
    expect(body.meta.nextCursor).toBeUndefined();
  });

  it('cursor=<id> continues the walk; nextCursor = last row kept', async () => {
    workOrderFindMany.mockResolvedValue(workOrderRows(4) as never);
    const body = await get('/api/v1/operations/work-orders?cursor=w9&limit=3');
    expect(workOrderFindMany).toHaveBeenCalledWith(
      expect.objectContaining({ cursor: { id: 'w9' }, skip: 1, take: 4 }),
    );
    expect(body.meta.nextCursor).toBe('w3');
  });
});

describe('GET /operations/reservations — keyset paging (additive, r444)', () => {
  it('without cursor: the offset window it always was — startsAt desc browse order + id tiebreaker', async () => {
    const body = await get('/api/v1/operations/reservations');
    expect(reservationFindMany).toHaveBeenCalledWith(
      expect.objectContaining({
        skip: 0,
        take: 20,
        orderBy: [{ startsAt: 'desc' }, { id: 'asc' }],
      }),
    );
    expect(body.data.map((r) => r.id)).toEqual(['r1', 'r2', 'r3']);
    expect(body.meta).toMatchObject({ page: 1, limit: 20, total: 9, totalPages: 1 });
    expect(body.meta.nextCursor).toBeUndefined();
  });

  it('cursor=<id> continues the walk; nextCursor = last row kept', async () => {
    reservationFindMany.mockResolvedValue(reservationRows(4) as never);
    const body = await get('/api/v1/operations/reservations?cursor=r9&limit=3');
    expect(reservationFindMany).toHaveBeenCalledWith(
      expect.objectContaining({ cursor: { id: 'r9' }, skip: 1, take: 4 }),
    );
    expect(body.meta.nextCursor).toBe('r3');
  });
});

describe('GET /operations/safety-incidents — keyset paging (additive, r444)', () => {
  it('without cursor: the offset window it always was — occurredAt desc browse order + id tiebreaker', async () => {
    const body = await get('/api/v1/operations/safety-incidents');
    expect(incidentFindMany).toHaveBeenCalledWith(
      expect.objectContaining({
        skip: 0,
        take: 20,
        orderBy: [{ occurredAt: 'desc' }, { id: 'asc' }],
      }),
    );
    expect(body.data.map((r) => r.id)).toEqual(['s1', 's2', 's3']);
    expect(body.meta).toMatchObject({ page: 1, limit: 20, total: 9, totalPages: 1 });
    expect(body.meta.nextCursor).toBeUndefined();
  });

  it('cursor=<id> continues the walk; nextCursor = last row kept', async () => {
    incidentFindMany.mockResolvedValue(incidentRows(4) as never);
    const body = await get('/api/v1/operations/safety-incidents?cursor=s9&limit=3');
    expect(incidentFindMany).toHaveBeenCalledWith(
      expect.objectContaining({ cursor: { id: 's9' }, skip: 1, take: 4 }),
    );
    expect(body.meta.nextCursor).toBe('s3');
  });
});