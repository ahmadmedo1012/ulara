/**
 * Backend unit test — optional keyset paging on GET /admin/unit-capabilities
 * (r352-unit-capabilities.routes.ts, the r444 offset→cursor slice; the r395
 * pattern). ADMIN caller (requireCapability UNIT_CAPABILITIES_ASSIGN — held by
 * DEFAULT_ROLE_CAPABILITIES[ADMIN]; requireInstitutionUnlessOwner → requireInstitution;
 * resolveAdminInstitutionScope non-OWNER → the verified context, explicit=false, so
 * assertOwnerTargetInstitution does NOT fire): without ?cursor the window is the
 * offset page it always was (skip/take, same meta, no nextCursor); ?cursor= (empty)
 * starts a walk, ?cursor=<id> continues it, `meta.nextCursor` appears only in cursor
 * mode. The id tiebreaker joins the orderBy in both modes (createdAt desc keeps the
 * browse order). The q/unitId/userId/includeSubtree filters keep riding both modes.
 * Default limit stays 20.
 *
 * NOTE the shared seat: the capability gate (applicableUnitGrants) ALSO calls
 * unitCapabilityGrant.findMany before the handler. Its args carry {userId,
 * institutionId, isActive} + a select (no skip/take/orderBy), so the list
 * assertions (objectContaining with skip/take/orderBy/cursor) match ONLY the list
 * call — the gate call never satisfies them.
 *
 * DB-free: the REAL app on an ephemeral port, prisma mocked — membership.findFirst
 * (requireInstitution) + rolePermission.findMany (getRolePermissions, cached) +
 * userPermission.findMany (getUserOverrides) + unitCapabilityGrant.findMany/count.
 * JWT signed via signAccessToken WITH an institutionId, the r352-people pattern.
 */
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { AddressInfo } from 'node:net';
import { Role } from '@prisma/client';

vi.mock('../../src/db.js', () => ({
  prisma: {
    membership: { findFirst: vi.fn() },
    rolePermission: { findMany: vi.fn() },
    userPermission: { findMany: vi.fn() },
    unitCapabilityGrant: { findMany: vi.fn(), count: vi.fn() },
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
const rolePermissionFindMany = vi.mocked(prisma.rolePermission.findMany);
const userPermissionFindMany = vi.mocked(prisma.userPermission.findMany);
const grantFindMany = vi.mocked(prisma.unitCapabilityGrant.findMany);
const grantCount = vi.mocked(prisma.unitCapabilityGrant.count);

const rows = (n: number) =>
  Array.from({ length: n }, (_, i) => ({
    id: `g${i + 1}`,
    institutionId: 'inst-1',
    userId: `u${i + 1}`,
    orgUnitId: null,
    capability: 'UNIT_CAPABILITIES_ASSIGN',
    isActive: true,
    createdAt: new Date(),
    orgUnit: { id: 'ou-1', nameAr: 'وحدة', type: 'FACULTY' },
    user: { id: `u${i + 1}`, email: 'a@b.c', firstName: 'أ', lastName: 'ب' },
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
  // Capability-gate seats: no DB role rows, no overrides — ADMIN's defaults carry
  // UNIT_CAPABILITIES_ASSIGN, so the gate passes regardless of these.
  rolePermissionFindMany.mockResolvedValue([] as never);
  userPermissionFindMany.mockResolvedValue([] as never);
  token = `Bearer ${signAccessToken('admin-1', Role.ADMIN, 'inst-1')}`;
  grantFindMany.mockResolvedValue(rows(3) as never);
  grantCount.mockResolvedValue(9 as never);
});

const get = (query: string) =>
  fetch(`${baseUrl}/api/v1/admin/unit-capabilities?${query}`, { headers: { authorization: token } }).then((r) =>
    r.json() as Promise<{ data: { id: string }[]; meta: Record<string, unknown> }>,
  );

describe('GET /admin/unit-capabilities — keyset paging (additive, r444)', () => {
  it('without cursor: the offset window it always was — default limit 20, byte-identical contract', async () => {
    const body = await get('');
    expect(grantFindMany).toHaveBeenCalledWith(
      expect.objectContaining({
        skip: 0,
        take: 20,
        orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
      }),
    );
    expect(body.data.map((r) => r.id)).toEqual(['g1', 'g2', 'g3']);
    expect(body.meta).toMatchObject({ page: 1, limit: 20, total: 9, totalPages: 1 });
    expect(body.meta.nextCursor).toBeUndefined();
  });

  it('cursor= (empty) starts a walk: limit+1 lookahead, no skip, no cursor seat', async () => {
    const body = await get('cursor=&limit=3');
    // The LIST call is the one carrying skip/take; find it among the calls.
    const listCall = grantFindMany.mock.calls
      .map((c) => c[0] as Record<string, unknown>)
      .find((c) => c.take !== undefined && c.orderBy !== undefined);
    expect(listCall!.take).toBe(4);
    expect(listCall!.skip).toBeUndefined();
    expect(listCall!.cursor).toBeUndefined();
    expect(body.meta).toMatchObject({ limit: 3, total: 9 });
  });

  it('cursor=<id> continues the walk; nextCursor = last row kept', async () => {
    grantFindMany.mockResolvedValue(rows(4) as never); // lookahead row present
    const body = await get('cursor=g9&limit=3');
    expect(grantFindMany).toHaveBeenCalledWith(
      expect.objectContaining({ cursor: { id: 'g9' }, skip: 1, take: 4 }),
    );
    expect(body.data.map((r) => r.id)).toEqual(['g1', 'g2', 'g3']);
    expect(body.meta.nextCursor).toBe('g3');
  });

  it('the last page of a walk: lookahead absent → nextCursor null', async () => {
    grantFindMany.mockResolvedValue(rows(2) as never); // fewer than limit+1
    const body = await get('cursor=g7&limit=3');
    expect(body.data.map((r) => r.id)).toEqual(['g1', 'g2']);
    expect(body.meta.nextCursor).toBeNull();
  });

  it('the q filter keeps riding the cursor walk', async () => {
    await get('cursor=&q=أحمد');
    expect(grantFindMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          user: expect.objectContaining({ OR: expect.any(Array) }),
        }),
        take: 21, // default limit 20 + the lookahead row
      }),
    );
  });
});
