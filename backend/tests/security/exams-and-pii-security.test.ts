/**
 * Security regression tests (V2/V9):
 *  - Cross-institution isolation on exams moderation queue, template moderate/detail/edit/clone,
 *    and question-bank moderation
 *  - PII minimization on /academic/learners and /institutional/people directories
 */
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { AddressInfo } from 'node:net';
import { Role } from '@prisma/client';

vi.mock('../../src/db.js', () => ({
  prisma: {
    membership: { findFirst: vi.fn() },
    userPermission: { findMany: vi.fn(async () => []) },
    rolePermission: { findMany: vi.fn(async () => []) },
    unitCapabilityGrant: { findMany: vi.fn(async () => []) },
    examTemplate: { findMany: vi.fn(async () => []), findUnique: vi.fn(), update: vi.fn(), updateMany: vi.fn(), create: vi.fn() },
    question: { findUnique: vi.fn(), update: vi.fn() },
    learnerProfile: { count: vi.fn(), findMany: vi.fn(), findUnique: vi.fn() },
    institutionalPerson: { count: vi.fn(), findMany: vi.fn(), findUnique: vi.fn() },
    positionAppointment: { findMany: vi.fn(async () => []) },
  },
  withRetry: vi.fn((fn: () => unknown) => fn()),
}));

import { createApp } from '../../src/app.js';
import { prisma } from '../../src/db.js';
import { signAccessToken } from '../../src/lib/jwt.js';

let baseUrl = '';
let server: ReturnType<ReturnType<typeof createApp>['listen']>;

beforeAll(() => {
  server = createApp().listen(0);
  baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});

afterAll(async () => {
  await new Promise<void>((resolve, reject) => server.close((err) => (err ? reject(err) : resolve())));
});

beforeEach(() => {
  vi.clearAllMocks();
});

const auth = (userId: string, role: Role, inst: string | null) => ({
  Authorization: `Bearer ${signAccessToken(userId, role, inst)}`,
});

describe('exams cross-institution moderation and template access (V2)', () => {
  it('GET /exams/moderation-queue fails closed when contextless and filters by verified institution', async () => {
    vi.mocked(prisma.userPermission.findMany).mockResolvedValue([
      { capability: 'EXAMS_MODERATE', grant: true },
    ] as never);

    const noCtx = await fetch(`${baseUrl}/api/v1/exams/moderation-queue`, {
      headers: auth('qual-1', Role.QUALITY, null),
    });
    expect(noCtx.status).toBe(403);

    vi.mocked(prisma.membership.findFirst).mockResolvedValue({ institutionId: 'inst-a' } as never);
    const ok = await fetch(`${baseUrl}/api/v1/exams/moderation-queue`, {
      headers: auth('qual-1', Role.QUALITY, 'inst-a'),
    });
    expect(ok.status).toBe(200);
    expect(prisma.examTemplate.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          status: 'PENDING_REVIEW',
          OR: [
            { offering: { course: { institutionId: 'inst-a' } } },
            { faculty: { institutionId: 'inst-a' } },
          ],
        }),
      }),
    );
  });

  it('POST /exams/templates/:id/moderate and GET /exams/templates/:id reject foreign institution (404)', async () => {
    vi.mocked(prisma.userPermission.findMany).mockResolvedValue([
      { capability: 'EXAMS_MODERATE', grant: true },
    ] as never);
    vi.mocked(prisma.membership.findFirst).mockResolvedValue({ institutionId: 'inst-a' } as never);
    vi.mocked(prisma.examTemplate.findUnique).mockResolvedValue({
      id: 'tpl-b',
      status: 'PENDING_REVIEW',
      authorId: 'teacher-b',
      offeringId: 'off-b',
      facultyId: null,
      offering: { id: 'off-b', teacherId: 'teacher-b', course: { name: 'B', code: 'B1', institutionId: 'inst-b' } },
      faculty: null,
      author: { firstName: 'T', lastName: 'B' },
      moderatedBy: null,
      questions: [],
      _count: { attempts: 0 },
    } as never);

    const modRes = await fetch(`${baseUrl}/api/v1/exams/templates/tpl-b/moderate`, {
      method: 'POST',
      headers: { ...auth('qual-a', Role.QUALITY, 'inst-a'), 'Content-Type': 'application/json' },
      body: JSON.stringify({ approve: true }),
    });
    expect(modRes.status).toBe(404);
    expect(prisma.examTemplate.update).not.toHaveBeenCalled();

    const getRes = await fetch(`${baseUrl}/api/v1/exams/templates/tpl-b`, {
      headers: auth('qual-a', Role.QUALITY, 'inst-a'),
    });
    expect(getRes.status).toBe(404);
  });

  it('POST /question-bank/:id/moderate rejects foreign-institution question (404) and shared question for non-OWNER (403)', async () => {
    vi.mocked(prisma.userPermission.findMany).mockResolvedValue([
      { capability: 'EXAMS_MODERATE', grant: true },
    ] as never);
    vi.mocked(prisma.membership.findFirst).mockResolvedValue({ institutionId: 'inst-a' } as never);
    vi.mocked(prisma.question.findUnique).mockResolvedValueOnce({
      id: 'q-b',
      category: { faculty: { institutionId: 'inst-b' }, department: null },
    } as never);

    const foreignRes = await fetch(`${baseUrl}/api/v1/question-bank/q-b/moderate`, {
      method: 'POST',
      headers: { ...auth('qual-a', Role.QUALITY, 'inst-a'), 'Content-Type': 'application/json' },
      body: JSON.stringify({ approve: true }),
    });
    expect(foreignRes.status).toBe(404);
    expect(prisma.question.update).not.toHaveBeenCalled();

    vi.mocked(prisma.question.findUnique).mockResolvedValueOnce({
      id: 'q-shared',
      category: { faculty: null, department: null },
    } as never);
    const sharedRes = await fetch(`${baseUrl}/api/v1/question-bank/q-shared/moderate`, {
      method: 'POST',
      headers: { ...auth('qual-a', Role.QUALITY, 'inst-a'), 'Content-Type': 'application/json' },
      body: JSON.stringify({ approve: true }),
    });
    expect(sharedRes.status).toBe(403);
    expect(prisma.question.update).not.toHaveBeenCalled();
  });
});

describe('directory PII minimization on /academic/learners and /institutional/people (V9)', () => {
  const sampleLearner = {
    id: 'lp-1',
    institutionId: 'inst-a',
    userId: 'stu-target',
    category: 'STUDENT',
    learnerNumber: 'UZ-2025-1',
    fullNameAr: 'طالب تجريبي',
    fullNameEn: 'Test Student',
    gender: 'M',
    birthDate: new Date('2004-01-01'),
    nationality: 'LY',
    nationalId: '119900112233',
    email: 'stu@zu.edu.ly',
    phone: '+218911234567',
    address: 'Tripoli St',
    notes: 'internal note',
    status: 'ACTIVE',
    orgUnitId: 'ou-1',
    orgUnit: { id: 'ou-1', nameAr: 'كلية الهندسة', type: 'FACULTY' },
    user: { id: 'stu-target', email: 'stu@zu.edu.ly', firstName: 'طالب', lastName: 'تجريبي' },
    _count: { programEnrollments: 1, trainingPlacements: 0, awardedCredentials: 0 },
  };

  it('strips nationalId/birthDate/phone/address/email/notes when a STUDENT lists or reads another learner', async () => {
    vi.mocked(prisma.membership.findFirst).mockResolvedValue({
      id: 'm-1',
      userId: 'stu-viewer',
      institutionId: 'inst-a',
      role: Role.STUDENT,
      isActive: true,
      institution: { id: 'inst-a', status: 'ACTIVE' },
      studentProfiles: [],
      teacherProfiles: [],
    } as never);
    vi.mocked(prisma.learnerProfile.count).mockResolvedValue(1);
    vi.mocked(prisma.learnerProfile.findMany).mockResolvedValue([sampleLearner] as never);

    const listRes = await fetch(`${baseUrl}/api/v1/academic/learners`, {
      headers: auth('stu-viewer', Role.STUDENT, 'inst-a'),
    });
    expect(listRes.status).toBe(200);
    const body = (await listRes.json()) as { data: Array<Record<string, unknown> & { user: { email: string } }> };
    const row = body.data[0]!;
    expect(row.nationalId).toBeNull();
    expect(row.birthDate).toBeNull();
    expect(row.phone).toBeNull();
    expect(row.address).toBeNull();
    expect(row.email).toBeNull();
    expect(row.notes).toBeNull();
    expect(row.user.email).toBe('');
    expect(row.fullNameAr).toBe('طالب تجريبي');
  });

  it('preserves full learner PII for ADMIN callers', async () => {
    vi.mocked(prisma.membership.findFirst).mockResolvedValue({
      id: 'm-admin',
      userId: 'admin-a',
      institutionId: 'inst-a',
      role: Role.ADMIN,
      isActive: true,
      institution: { id: 'inst-a', status: 'ACTIVE' },
      studentProfiles: [],
      teacherProfiles: [],
    } as never);
    vi.mocked(prisma.learnerProfile.findUnique).mockResolvedValue(sampleLearner as never);

    const res = await fetch(`${baseUrl}/api/v1/academic/learners/lp-1`, {
      headers: auth('admin-a', Role.ADMIN, 'inst-a'),
    });
    expect(res.status).toBe(200);
    const body = (await res.json()) as { data: typeof sampleLearner };
    expect(body.data.nationalId).toBe('119900112233');
    expect(body.data.phone).toBe('+218911234567');
  });

  it('strips staff PII and unitCapabilityGrants when a STUDENT reads /institutional/people/:id', async () => {
    vi.mocked(prisma.membership.findFirst).mockResolvedValue({
      id: 'm-1',
      userId: 'stu-viewer',
      institutionId: 'inst-a',
      role: Role.STUDENT,
      isActive: true,
      institution: { id: 'inst-a', status: 'ACTIVE' },
      studentProfiles: [],
      teacherProfiles: [],
    } as never);
    vi.mocked(prisma.institutionalPerson.findUnique).mockResolvedValue({
      id: 'person-1',
      institutionId: 'inst-a',
      userId: 'staff-1',
      staffNumber: 'EMP-99',
      fullNameAr: 'د. سالم',
      fullNameEn: null,
      category: 'ACADEMIC_STAFF',
      primaryOrgUnitId: null,
      staffStatus: 'ACTIVE',
      hiredAt: null,
      endedAt: null,
      email: 'salem@zu.edu.ly',
      phone: '+218920000000',
      notes: 'hr note',
      createdAt: new Date(),
      updatedAt: new Date(),
    } as never);

    const res = await fetch(`${baseUrl}/api/v1/institutional/people/person-1`, {
      headers: auth('stu-viewer', Role.STUDENT, 'inst-a'),
    });
    expect(res.status).toBe(200);
    const body = (await res.json()) as {
      data: { person: Record<string, unknown>; unitCapabilityGrants: unknown[] };
    };
    expect(body.data.person.email).toBeNull();
    expect(body.data.person.phone).toBeNull();
    expect(body.data.person.notes).toBeNull();
    expect(body.data.person.staffNumber).toBeNull();
    expect(body.data.unitCapabilityGrants).toEqual([]);
  });
});
