/**
 * r380 — the AUTHORIZATION MATRIX, as behavior (not as a claim).
 *
 * The static inventory (`backend/scripts/audit-routes.mjs` +
 * `tests/contract/route-authz.test.ts`) proves every route carries a guard.
 * This suite proves the guards MEAN what the matrix says, by walking the real
 * Express app with real access tokens and a mocked Prisma boundary
 * (`tests/http/health.test.ts` harness pattern — DB-free).
 *
 * The five invariants the brief names, one `describe` each:
 *
 *   1. SELF-DATA     — a student can read their own profile/grades, never
 *                      another user's; a student's grade read is pinned to
 *                      their own rows server-side.
 *   2. TEACHER SCOPE — a teacher reads/grades only offerings they teach;
 *                      a foreign submission is 403 before any write.
 *   3. QUALITY       — read-only at the route layer: no mutation admits the
 *                      role, and the quality views refuse non-oversight roles.
 *   4. INSTITUTION   — an ADMIN context is DB-verified; a foreign offering is
 *                      404 on read (no existence leak), a contextless ADMIN
 *                      fails closed with INSTITUTION_CONTEXT_REQUIRED.
 *   5. OWNER/ADMIN   — /owner/* is OWNER-only; /admin/* admits ADMIN but not
 *                      STUDENT/QUALITY; OWNER reaches both.
 *
 * Every expectation is a status code + (where meaningful) the exact Prisma
 * `where` the handler built — so a widened query is a red test, not a review
 * note.
 */
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { AddressInfo } from 'node:net';
import { Role } from '@prisma/client';

vi.mock('../../src/db.js', () => ({
  prisma: {
    user: { findUnique: vi.fn(), findMany: vi.fn(), count: vi.fn(), groupBy: vi.fn() },
    membership: { findFirst: vi.fn() },
    rolePermission: { findMany: vi.fn() },
    userPermission: { findMany: vi.fn() },
    unitCapabilityGrant: { findMany: vi.fn() },
    courseOffering: { findUnique: vi.fn(), count: vi.fn() },
    course: { count: vi.fn() },
    grade: { findMany: vi.fn() },
    submission: { findUnique: vi.fn(), updateMany: vi.fn() },
    notification: { create: vi.fn() },
    attendanceRecord: { groupBy: vi.fn() },
    $queryRaw: vi.fn(),
    researchPaper: { groupBy: vi.fn() },
    lecture: { count: vi.fn() },
    enrollment: { count: vi.fn() },
    auditLog: { count: vi.fn() },
    institution: { findUnique: vi.fn() },
    $transaction: vi.fn(),
  },
  withRetry: vi.fn(),
}));

import { createApp } from '../../src/app.js';
import { prisma } from '../../src/db.js';
import { signAccessToken } from '../../src/lib/jwt.js';

type Server = ReturnType<ReturnType<typeof createApp>['listen']>;

const INST_A = 'inst-aaaa';
const INST_B = 'inst-bbbb';
const STU_A = 'stu-aaaa';
const STU_B = 'stu-bbbb';
const TEA_A = 'tea-aaaa';
const TEA_B = 'tea-bbbb';
const ADM_A = 'adm-aaaa';
const ADM_B = 'adm-bbbb';
const QUA_A = 'qua-aaaa';
const OWN = 'own-aaaa';

const token = (id: string, role: Role, inst: string | null = INST_A) => signAccessToken(id, role, inst);

let server: Server;
let baseUrl: string;

beforeAll(() => {
  server = createApp().listen(0);
  baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});

afterAll(async () => {
  await new Promise<void>((resolve, reject) => server.close((e) => (e ? reject(e) : resolve())));
});

/** Default resolutions: no permissions, no memberships, empty lists. */
beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(prisma.rolePermission.findMany).mockResolvedValue([] as never);
  vi.mocked(prisma.userPermission.findMany).mockResolvedValue([] as never);
  vi.mocked(prisma.unitCapabilityGrant.findMany).mockResolvedValue([] as never);
  vi.mocked(prisma.grade.findMany).mockResolvedValue([] as never);
  vi.mocked(prisma.user.findMany).mockResolvedValue([] as never);
  vi.mocked(prisma.user.count).mockResolvedValue(0 as never);
  vi.mocked(prisma.course.count).mockResolvedValue(0 as never);
  vi.mocked(prisma.courseOffering.count).mockResolvedValue(0 as never);
  vi.mocked(prisma.enrollment.count).mockResolvedValue(0 as never);
  vi.mocked(prisma.auditLog.count).mockResolvedValue(0 as never);
  vi.mocked(prisma.user.groupBy).mockResolvedValue([] as never);
  vi.mocked(prisma.attendanceRecord.groupBy).mockResolvedValue([] as never);
  vi.mocked(prisma.$queryRaw).mockResolvedValue([] as never);
  vi.mocked(prisma.researchPaper.groupBy).mockResolvedValue([] as never);
  vi.mocked(prisma.lecture.count).mockResolvedValue(0 as never);
  vi.mocked(prisma.user.findUnique).mockResolvedValue(null as never);
  vi.mocked(prisma.membership.findFirst).mockResolvedValue(null as never);
  const tx = {
    submission: {
      updateMany: vi.fn().mockResolvedValue({ count: 1 }),
      findUnique: vi.fn().mockResolvedValue({
        id: 'sub-1',
        grade: 80,
        status: 'GRADED',
        submittedAt: new Date(),
      }),
    },
    notification: { create: vi.fn().mockResolvedValue({}) },
  };
  const transactionImpl = async (fn: (client: unknown) => Promise<unknown>) => fn(tx);
  vi.mocked(prisma.$transaction).mockImplementation(transactionImpl as never);
});

const get = (path: string, tok: string) =>
  fetch(`${baseUrl}/api/v1${path}`, { headers: { authorization: `Bearer ${tok}` } });

const post = (path: string, tok: string, body: unknown) =>
  fetch(`${baseUrl}/api/v1${path}`, {
    method: 'POST',
    headers: { authorization: `Bearer ${tok}`, 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });

const errorCode = async (res: Response): Promise<string> => {
  const body = (await res.json()) as { error?: { code?: string } };
  return body.error?.code ?? '(none)';
};

// ─── 1. SELF-DATA ─────────────────────────────────────────────────

describe('INVARIANT 1 — a student cannot read another user\'s data', () => {
  it('GET /users/:id for another student is 403 and never touches the DB', async () => {
    const res = await get(`/users/${STU_B}`, token(STU_A, Role.STUDENT));
    expect(res.status).toBe(403);
    expect(prisma.user.findUnique).not.toHaveBeenCalled();
  });

  it('GET /users/:id for the caller is 200 (self-read allowed)', async () => {
    vi.mocked(prisma.membership.findFirst).mockResolvedValue({ institutionId: INST_A } as never);
    vi.mocked(prisma.user.findUnique).mockResolvedValue({
      id: STU_A,
      email: 'a@example.test',
      role: Role.STUDENT,
      firstName: 'أ',
      lastName: 'ب',
      avatarColor: null,
      avatarInitials: null,
      isActive: true,
      createdAt: new Date(),
      studentProfiles: [],
      teacherProfiles: [],
    } as never);
    const res = await get(`/users/${STU_A}`, token(STU_A, Role.STUDENT));
    expect(res.status).toBe(200);
    const body = (await res.json()) as { data: { id: string } };
    expect(body.data.id).toBe(STU_A);
  });

  it('a TEACHER reading someone else is 403 (self-or-admin only)', async () => {
    const res = await get(`/users/${STU_B}`, token(TEA_A, Role.TEACHER));
    expect(res.status).toBe(403);
  });

  it('a student\'s grade read is pinned to studentId = caller (own-data-only)', async () => {
    // actively enrolled in off-1
    vi.mocked(prisma.courseOffering.findUnique).mockResolvedValue({
      teacherId: TEA_A,
      enrollments: [{ id: 'enr-1' }],
    } as never);
    const res = await get('/offerings/off-1/grades', token(STU_A, Role.STUDENT));
    expect(res.status).toBe(200);
    expect(prisma.grade.findMany).toHaveBeenCalledTimes(1);
    const args = vi.mocked(prisma.grade.findMany).mock.calls[0]![0] as {
      where: Record<string, unknown>;
    };
    expect(args.where).toEqual({ offeringId: 'off-1', studentId: STU_A });
  });

  it('a student NOT enrolled in the offering cannot read its grades (403)', async () => {
    vi.mocked(prisma.courseOffering.findUnique).mockResolvedValue({
      teacherId: TEA_A,
      enrollments: [],
    } as never);
    const res = await get('/offerings/off-1/grades', token(STU_A, Role.STUDENT));
    expect(res.status).toBe(403);
    expect(prisma.grade.findMany).not.toHaveBeenCalled();
  });
});

// ─── 2. TEACHER SCOPE ─────────────────────────────────────────────

describe('INVARIANT 2 — a teacher is limited to their own offerings', () => {
  it('GET grades of a foreign offering is 403', async () => {
    vi.mocked(prisma.courseOffering.findUnique).mockResolvedValue({
      teacherId: TEA_A,
      enrollments: [],
    } as never);
    const res = await get('/offerings/off-1/grades', token(TEA_B, Role.TEACHER));
    expect(res.status).toBe(403);
    expect(prisma.grade.findMany).not.toHaveBeenCalled();
  });

  it('the owning teacher reads the roster grades (no studentId filter)', async () => {
    vi.mocked(prisma.courseOffering.findUnique).mockResolvedValue({
      teacherId: TEA_A,
      enrollments: [],
    } as never);
    const res = await get('/offerings/off-1/grades', token(TEA_A, Role.TEACHER));
    expect(res.status).toBe(200);
    const args = vi.mocked(prisma.grade.findMany).mock.calls[0]![0] as {
      where: Record<string, unknown>;
    };
    expect(args.where).toEqual({ offeringId: 'off-1' });
  });

  it('grading a submission on a foreign offering is 403 and writes nothing', async () => {
    vi.mocked(prisma.submission.findUnique).mockResolvedValue({
      id: 'sub-1',
      studentId: STU_A,
      submittedAt: new Date(),
      assignment: { offeringId: 'off-1', maxScore: 100, title: 'تكليف' },
      student: { firstName: 'أ', lastName: 'ب' },
    } as never);
    vi.mocked(prisma.courseOffering.findUnique).mockResolvedValue({ teacherId: TEA_A } as never);

    const res = await post('/submissions/sub-1/grade', token(TEA_B, Role.TEACHER), { grade: 90 });
    expect(res.status).toBe(403);
    expect(prisma.$transaction).not.toHaveBeenCalled();
    expect(prisma.notification.create).not.toHaveBeenCalled();
  });

  it('the owning teacher CAN grade (200), through the transaction', async () => {
    vi.mocked(prisma.submission.findUnique).mockResolvedValue({
      id: 'sub-1',
      studentId: STU_A,
      submittedAt: new Date('2026-01-01T00:00:00Z'),
      assignment: { offeringId: 'off-1', maxScore: 100, title: 'تكليف' },
      student: { firstName: 'أ', lastName: 'ب' },
    } as never);
    vi.mocked(prisma.courseOffering.findUnique).mockResolvedValue({ teacherId: TEA_A } as never);

    const res = await post('/submissions/sub-1/grade', token(TEA_A, Role.TEACHER), { grade: 90 });
    expect(res.status).toBe(200);
    expect(prisma.$transaction).toHaveBeenCalledTimes(1);
  });

  it('a student cannot grade at all (role guard, 403)', async () => {
    const res = await post('/submissions/sub-1/grade', token(STU_A, Role.STUDENT), { grade: 100 });
    expect(res.status).toBe(403);
    expect(prisma.submission.findUnique).not.toHaveBeenCalled();
  });
});

// ─── 3. QUALITY ───────────────────────────────────────────────────

describe('INVARIANT 3 — QUALITY is read-only', () => {
  it('POST /offerings/:id/grades refuses the quality role (403)', async () => {
    const res = await post('/offerings/off-1/grades', token(QUA_A, Role.QUALITY), {
      grades: [{ studentId: STU_A, kind: 'MIDTERM', score: 10 }],
    });
    expect(res.status).toBe(403);
  });

  it('QUALITY reads the offering roster as oversight (200, no student pin)', async () => {
    vi.mocked(prisma.membership.findFirst).mockResolvedValue({ institutionId: INST_A } as never);
    vi.mocked(prisma.courseOffering.findUnique).mockResolvedValue({
      teacherId: TEA_A,
      enrollments: [],
      course: { institutionId: INST_A },
    } as never);
    const res = await get('/offerings/off-1/grades', token(QUA_A, Role.QUALITY));
    expect(res.status).toBe(200);
    const args = vi.mocked(prisma.grade.findMany).mock.calls[0]![0] as {
      where: Record<string, unknown>;
    };
    expect(args.where).toEqual({ offeringId: 'off-1' });
  });

  it('GET /quality/overview refuses STUDENT and TEACHER, allows QUALITY', async () => {
    expect((await get('/quality/overview', token(STU_A, Role.STUDENT))).status).toBe(403);
    expect((await get('/quality/overview', token(TEA_A, Role.TEACHER))).status).toBe(403);

    vi.mocked(prisma.membership.findFirst).mockResolvedValue({ institutionId: INST_A } as never);
    const ok = await get('/quality/overview', token(QUA_A, Role.QUALITY));
    expect(ok.status).toBe(200);
    // The institution scope really reached the aggregate query.
    const groupBy = vi.mocked(prisma.user.groupBy).mock.calls[0]![0] as {
      where?: { memberships?: { some?: { institutionId?: string } } };
    };
    expect(groupBy.where?.memberships?.some?.institutionId).toBe(INST_A);
  });

  it('the quality surface has no mutation route at all (static source pin)', async () => {
    const { readdirSync, readFileSync } = await import('node:fs');
    const { join } = await import('node:path');
    const dir = join(process.cwd(), 'src', 'http', 'routes');
    const offenders: string[] = [];
    for (const file of readdirSync(dir).filter((f) => f.endsWith('.ts'))) {
      const text = readFileSync(join(dir, file), 'utf8');
      for (const m of text.matchAll(/router\.(post|put|patch|delete)\s*\(\s*['"`]([^'"`]*quality[^'"`]*)/g)) {
        offenders.push(`${file}:${m[1]}:${m[2]}`);
      }
    }
    expect(offenders).toEqual([]);
  });
});

// ─── 4. INSTITUTION SCOPE ────────────────────────────────────────

describe('INVARIANT 4 — institutional callers are scoped to their institution', () => {
  it('a contextless ADMIN fails closed with INSTITUTION_CONTEXT_REQUIRED (403)', async () => {
    vi.mocked(prisma.user.findUnique).mockResolvedValue({
      role: Role.ADMIN,
      scopeFacultyId: null,
    } as never);
    const res = await get('/users', token(ADM_A, Role.ADMIN, null));
    expect(res.status).toBe(403);
    expect(await errorCode(res)).toBe('INSTITUTION_CONTEXT_REQUIRED');
    expect(prisma.user.findMany).not.toHaveBeenCalled();
  });

  it('an ADMIN from another institution reading an offering gets 404, not data', async () => {
    vi.mocked(prisma.membership.findFirst).mockResolvedValue({ institutionId: INST_B } as never);
    vi.mocked(prisma.courseOffering.findUnique).mockResolvedValue({
      course: { institutionId: INST_A },
    } as never);
    const res = await get('/offerings/off-1/grades', token(ADM_B, Role.ADMIN, INST_B));
    expect(res.status).toBe(404);
    expect(prisma.grade.findMany).not.toHaveBeenCalled();
  });

  it('an ADMIN reading a user of another institution gets 404 (no existence leak)', async () => {
    // #1 the caller's context re-verification; #2 the target's membership —
    // absent in inst-a, so the read must not even reach the user row.
    vi.mocked(prisma.membership.findFirst)
      .mockResolvedValueOnce({ institutionId: INST_A } as never)
      .mockResolvedValueOnce(null as never);
    const res = await get(`/users/${STU_B}`, token(ADM_A, Role.ADMIN));
    expect(res.status).toBe(404);
    expect(prisma.user.findUnique).not.toHaveBeenCalled();
  });

  it('the same ADMIN reads a user of their own institution (200)', async () => {
    vi.mocked(prisma.membership.findFirst)
      .mockResolvedValueOnce({ institutionId: INST_A } as never)
      .mockResolvedValueOnce({ id: 'mem-target' } as never);
    vi.mocked(prisma.user.findUnique)
      .mockResolvedValueOnce({
        id: STU_B,
        email: 'b@example.test',
        role: Role.STUDENT,
        firstName: 'س',
        lastName: 'ص',
        avatarColor: null,
        avatarInitials: null,
        isActive: true,
        createdAt: new Date(),
        studentProfiles: [],
        teacherProfiles: [],
      } as never)
      // getGovernanceScope (called AFTER the target read)
      .mockResolvedValueOnce({ role: Role.ADMIN, scopeFacultyId: null } as never);
    const res = await get(`/users/${STU_B}`, token(ADM_A, Role.ADMIN));
    expect(res.status).toBe(200);
  });
});

// ─── 5. OWNER / ADMIN SEPARATION ─────────────────────────────────

describe('INVARIANT 5 — OWNER and ADMIN are separate', () => {
  it('GET /owner/stats refuses ADMIN (403) and admits OWNER (200)', async () => {
    expect((await get('/owner/stats', token(ADM_A, Role.ADMIN))).status).toBe(403);

    const res = await get('/owner/stats', token(OWN, Role.OWNER, null));
    expect(res.status).toBe(200);
    const body = (await res.json()) as { data: { totalUsers: number } };
    expect(body.data.totalUsers).toBe(0);
  });

  it('the owner router is OWNER-gated at the router level (static source pin)', async () => {
    const { readFileSync } = await import('node:fs');
    const { join } = await import('node:path');
    const src = readFileSync(join(process.cwd(), 'src', 'http', 'routes', 'owner.routes.ts'), 'utf8');
    expect(src).toMatch(/router\.use\(requireRole\(Role\.OWNER\)\)/);
  });

  it('GET /admin/students admits ADMIN, refuses STUDENT and QUALITY', async () => {
    vi.mocked(prisma.user.findUnique).mockResolvedValue({
      role: Role.ADMIN,
      scopeFacultyId: null,
    } as never);
    vi.mocked(prisma.membership.findFirst).mockResolvedValue({ institutionId: INST_A } as never);

    expect((await get('/admin/students', token(STU_A, Role.STUDENT))).status).toBe(403);
    expect((await get('/admin/students', token(QUA_A, Role.QUALITY))).status).toBe(403);

    const res = await get('/admin/students', token(ADM_A, Role.ADMIN));
    expect(res.status).toBe(200);
    const findMany = vi.mocked(prisma.user.findMany).mock.calls[0]![0] as {
      where?: { AND?: Array<{ memberships?: { some?: { institutionId?: string } } }> };
    };
    const scopes = findMany.where?.AND ?? [];
    expect(
      scopes.some((s) => s.memberships?.some?.institutionId === INST_A),
      'the admin list must carry the verified institution scope',
    ).toBe(true);
  });

  it('the OWNER reaches the admin surface too (the full-set invariant)', async () => {
    vi.mocked(prisma.user.findUnique).mockResolvedValue({
      role: Role.OWNER,
      scopeFacultyId: null,
    } as never);
    const res = await get('/admin/students', token(OWN, Role.OWNER, null));
    expect(res.status).toBe(200);
  });
});
