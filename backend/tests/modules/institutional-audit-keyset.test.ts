/**
 * Backend unit test — optional keyset paging on GET /institutional/audit-logs
 * (r352-audit.routes.ts, the r441 N3 slice; the r395 pattern). ADMIN
 * caller with a verified institution context (requireInstitution's
 * membership.findFirst mocked ACTIVE, AUDIT_BROWSE from the default cap
 * set with the two capability rig DB seats empty): without ?cursor the
 * window is the offset page it always was (skip/take, same meta, no
 * nextCursor); ?cursor= (empty) starts a walk, ?cursor=<id> continues
 * it, `meta.nextCursor` appears only in cursor mode. The id tiebreaker
 * joins the orderBy in both modes. The tenant fence (the
 * SERVER-VERIFIED institutionId) and the A4 filter grammar
 * (entityType→resourceType mapping) keep riding both modes.
 *
 * DB-free: the REAL app on an ephemeral port, prisma mocked, JWT signed
 * via signAccessToken (the client-error-keyset.test.ts pattern).
 */
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { AddressInfo } from 'node:net';
import { Role } from '@prisma/client';

vi.mock('../../src/db.js', () => ({
  prisma: {
    user: { findUnique: vi.fn() },
    membership: { findFirst: vi.fn() },
    rolePermission: { findMany: vi.fn() },
    userPermission: { findMany: vi.fn() },
    // the capability-in-context path (assertCapabilityIn with the token's
    // inst claim) reads unit grants; the error handler's operational-alert
    // seat stays mocked so a handler error cannot mask itself.
    unitCapabilityGrant: { findMany: vi.fn() },
    operationalAlert: { create: vi.fn() },
    auditLog: { findMany: vi.fn(), count: vi.fn() },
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

const findMany = vi.mocked(prisma.auditLog.findMany);
const count = vi.mocked(prisma.auditLog.count);

const rows = (n: number) => Array.from({ length: n }, (_, i) => ({ id: `t${i + 1}` }));
let token: string;

beforeEach(async () => {
  vi.clearAllMocks();
  vi.mocked(prisma.user.findUnique).mockResolvedValue({
    id: 'admin-1',
    firstName: 'مدير',
    lastName: 'الجامعة',
    email: 'admin@ulara.dev',
    role: Role.ADMIN,
    institutionId: 'inst-1',
  } as never);
  // requireInstitution's verified context: an ACTIVE membership of an
  // ACTIVE institution (profiles empty — the ADMIN needs none here).
  vi.mocked(prisma.membership.findFirst).mockResolvedValue({
    id: 'm-1',
    userId: 'admin-1',
    institutionId: 'inst-1',
    role: Role.ADMIN,
    isActive: true,
    institution: {
      id: 'inst-1',
      name: 'جامعة أولارا',
      nameEn: null,
      slug: 'ulara',
      status: 'ACTIVE',
    },
    studentProfiles: [],
    teacherProfiles: [],
  } as never);
  // the capability rig: ADMIN's default caps carry AUDIT_BROWSE — the
  // two DB seats (rolePermission cache + userPermission overrides) empty.
  vi.mocked(prisma.rolePermission.findMany).mockResolvedValue([] as never);
  vi.mocked(prisma.userPermission.findMany).mockResolvedValue([] as never);
  vi.mocked(prisma.unitCapabilityGrant.findMany).mockResolvedValue([] as never);
  token = `Bearer ${signAccessToken('admin-1', Role.ADMIN, 'inst-1')}`;
  findMany.mockResolvedValue(rows(3) as never);
  count.mockResolvedValue(9 as never);
});

const get = (query: string) =>
  fetch(`${baseUrl}/api/v1/institutional/audit-logs?${query}`, { headers: { authorization: token } }).then((r) =>
    r.json() as Promise<{ data: { id: string }[]; meta: Record<string, unknown> }>,
  );

describe('GET /institutional/audit-logs — keyset paging (additive, r441)', () => {
  it('without cursor: the offset window it always was (byte-identical contract)', async () => {
    const body = await get('page=2&limit=20');
    expect(findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        skip: 20,
        take: 20,
        orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
      }),
    );
    expect(body.data.map((r) => r.id)).toEqual(['t1', 't2', 't3']);
    expect(body.meta).toMatchObject({ page: 2, limit: 20, total: 9, totalPages: 1 });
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

  it('cursor=<id> continues the walk from the row after that id; nextCursor = last row kept', async () => {
    findMany.mockResolvedValue(rows(4) as never); // lookahead row present
    const body = await get('cursor=t9&limit=3');
    expect(findMany).toHaveBeenCalledWith(
      expect.objectContaining({ cursor: { id: 't9' }, skip: 1, take: 4 }),
    );
    expect(body.data.map((r) => r.id)).toEqual(['t1', 't2', 't3']);
    expect(body.meta.nextCursor).toBe('t3');
  });

  it('the last page of a walk: lookahead absent → nextCursor null', async () => {
    findMany.mockResolvedValue(rows(2) as never); // fewer than limit+1
    const body = await get('cursor=t7&limit=3');
    expect(body.data.map((r) => r.id)).toEqual(['t1', 't2']);
    expect(body.meta.nextCursor).toBeNull();
  });

  it('the validate seat repaired: malformed params are a clean 400, not the NaN→500 they were', async () => {
    // The route previously called validate(auditListSchema) with no source
    // arg — the DEFAULT is 'body', so the QUERY was never parsed: raw
    // strings flowed into skip/take ('?page=abc' → NaN → prisma throw →
    // 500). The 'query' seat pins the same fix every other list carries.
    const r = await fetch(`${baseUrl}/api/v1/institutional/audit-logs?page=abc`, {
      headers: { authorization: token },
    });
    expect(r.status).toBe(400);
    const body = (await r.json()) as { error: { code: string } };
    expect(body.error.code).toBe('VALIDATION_ERROR');
    expect(findMany).not.toHaveBeenCalled();
  });

  it('the tenant fence + the A4 filter grammar keep riding the cursor walk', async () => {
    await get('cursor=&entityType=User&actorId=admin-2&q=login');
    expect(findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          institutionId: 'inst-1', // the server-verified context, never client-supplied
          resourceType: 'User',
          userId: 'admin-2',
          OR: [
            { action: { contains: 'login', mode: 'insensitive' } },
            { resourceType: { contains: 'login', mode: 'insensitive' } },
          ],
        }),
        take: 21,
      }),
    );
  });
});
