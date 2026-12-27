/**
 * r382 regression — student dashboard faculty exam templates.
 *
 * The exam-template leg of GET /me/dashboard returns published templates by
 * (enrolled offeringId OR facultyId). The r382 flatten resolves course
 * name/code from the enrollment rows only, so a faculty template whose
 * offering the student is NOT enrolled in lost its course identity (null)
 * where the old nested select returned it. This pins:
 *  - faculty template on enrolled offering → course from enrollment
 *  - faculty template on NON-enrolled offering → course must still resolve
 *  - offering-less faculty template → nulls (nothing to resolve; no crash)
 */
import { afterAll, beforeAll, expect, it, vi } from 'vitest';
import type { AddressInfo } from 'node:net';
import { Role } from '@prisma/client';

vi.mock('../../src/db.js', () => ({
  prisma: {
    membership: { findFirst: vi.fn() }, enrollment: { findMany: vi.fn() },
    studentProfile: { findFirst: vi.fn(), count: vi.fn() },
    lecture: { groupBy: vi.fn() }, attendanceRecord: { groupBy: vi.fn() }, attendanceSession: { count: vi.fn() },
    assignment: { findMany: vi.fn(), count: vi.fn() }, liveSession: { findMany: vi.fn() },
    examTemplate: { findMany: vi.fn() }, examAttempt: { findMany: vi.fn() },
    courseOffering: { findMany: vi.fn() },
  }, withRetry: vi.fn(),
}));

import { createApp } from '../../src/app.js';
import { prisma } from '../../src/db.js';
import { signAccessToken } from '../../src/lib/jwt.js';

let server: ReturnType<ReturnType<typeof createApp>['listen']>;
let base: string;

beforeAll(() => {
  server = createApp().listen(0);
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});

afterAll(async () => { await new Promise<void>((r) => server.close(() => r())); });

it('faculty templates keep their course identity; offering-less templates stay null', async () => {
  vi.mocked(prisma.membership.findFirst).mockResolvedValue({ institutionId: 'inst-fac' } as never);
  vi.mocked(prisma.studentProfile.findFirst).mockResolvedValue({
    facultyId: 'f1', gpa: 3, totalXp: 7, level: 1, year: 2,
  } as never);
  // the student is enrolled in exactly ONE offering (off-enrolled)
  vi.mocked(prisma.enrollment.findMany).mockResolvedValue([{
    id: 'enr1', progressPct: 50,
    offering: {
      id: 'off-enrolled', course: { name: 'هندسة البرمجيات', code: 'SE301' },
      schedule: [],
    },
  }] as never);
  vi.mocked(prisma.lecture.groupBy).mockResolvedValue([]);
  vi.mocked(prisma.attendanceRecord.groupBy).mockResolvedValue([]);
  vi.mocked(prisma.attendanceSession.count).mockResolvedValue(0);
  vi.mocked(prisma.assignment.findMany).mockResolvedValue([]);
  vi.mocked(prisma.assignment.count).mockResolvedValue(0);
  vi.mocked(prisma.liveSession.findMany).mockResolvedValue([]);
  const now = new Date();
  const openAt = new Date(now.getTime() - 60_000);
  const closeAt = new Date(now.getTime() + 3_600_000);
  vi.mocked(prisma.examTemplate.findMany).mockResolvedValue([
    {
      id: 'tpl-fac', kind: 'QUIZ', title: 'اختبار كلية', openAt, closeAt,
      offeringId: 'off-faculty', facultyId: 'f1', faculty: { name: 'كلية العلوم' },
    },
    {
      id: 'tpl-enr', kind: 'QUIZ', title: 'اختبار مقرر', openAt, closeAt,
      offeringId: 'off-enrolled', facultyId: null, faculty: null,
    },
    {
      id: 'tpl-null', kind: 'QUIZ', title: 'اختبار عام', openAt, closeAt,
      offeringId: null, facultyId: 'f1', faculty: { name: 'كلية العلوم' },
    },
  ] as never);
  vi.mocked(prisma.studentProfile.count).mockResolvedValue(1);
  vi.mocked(prisma.examAttempt.findMany).mockResolvedValue([]);
  // batched fill for offerings outside the enrollments (only after the fix)
  vi.mocked(prisma.courseOffering.findMany).mockResolvedValue([
    { id: 'off-faculty', course: { name: 'الذكاء الاصطناعي', code: 'AI101' } },
  ] as never);

  const res = await fetch(`${base}/api/v1/me/dashboard`, {
    headers: { authorization: `Bearer ${signAccessToken('student-fac', Role.STUDENT, 'inst-fac')}` },
  });
  expect(res.status).toBe(200);
  const body = (await res.json()) as {
    data: { agenda: { exams: { id: string; courseName: string | null; courseCode: string | null }[] } };
  };
  const byId = new Map(body.data.agenda.exams.map((e) => [e.id, e]));
  expect(byId.get('tpl-enr')).toMatchObject({ courseName: 'هندسة البرمجيات', courseCode: 'SE301' });
  expect(byId.get('tpl-fac')).toMatchObject({ courseName: 'الذكاء الاصطناعي', courseCode: 'AI101' });
  expect(byId.get('tpl-null')).toMatchObject({ courseName: null, courseCode: null });
});

function mockBaseDashboard() {
  vi.clearAllMocks();
  vi.mocked(prisma.membership.findFirst).mockResolvedValue({ institutionId: 'inst-fac' } as never);
  vi.mocked(prisma.studentProfile.findFirst).mockResolvedValue({
    facultyId: 'f1', gpa: 3, totalXp: 7, level: 1, year: 2,
  } as never);
  vi.mocked(prisma.enrollment.findMany).mockResolvedValue([{
    id: 'enr1', progressPct: 50,
    offering: {
      id: 'off-enrolled', course: { name: 'هندسة البرمجيات', code: 'SE301' },
      schedule: [],
    },
  }] as never);
  vi.mocked(prisma.lecture.groupBy).mockResolvedValue([]);
  vi.mocked(prisma.attendanceRecord.groupBy).mockResolvedValue([]);
  vi.mocked(prisma.attendanceSession.count).mockResolvedValue(0);
  vi.mocked(prisma.assignment.findMany).mockResolvedValue([]);
  vi.mocked(prisma.assignment.count).mockResolvedValue(0);
  vi.mocked(prisma.liveSession.findMany).mockResolvedValue([]);
  vi.mocked(prisma.studentProfile.count).mockResolvedValue(1);
  vi.mocked(prisma.examAttempt.findMany).mockResolvedValue([]);
}

function window() {
  const now = new Date();
  return { openAt: new Date(now.getTime() - 60_000), closeAt: new Date(now.getTime() + 3_600_000) };
}

async function getDashboard() {
  return fetch(`${base}/api/v1/me/dashboard`, {
    headers: { authorization: `Bearer ${signAccessToken('student-fac', Role.STUDENT, 'inst-fac')}` },
  });
}

it('duplicate faculty offeringIds dedupe into a single batched fill', async () => {
  mockBaseDashboard();
  const { openAt, closeAt } = window();
  // TWO faculty templates share the SAME non-enrolled offering
  vi.mocked(prisma.examTemplate.findMany).mockResolvedValue([
    { id: 'tpl-a', kind: 'QUIZ', title: 'كلية أ', openAt, closeAt, offeringId: 'off-faculty', facultyId: 'f1', faculty: { name: 'كلية العلوم' } },
    { id: 'tpl-b', kind: 'QUIZ', title: 'كلية ب', openAt, closeAt, offeringId: 'off-faculty', facultyId: 'f1', faculty: { name: 'كلية العلوم' } },
  ] as never);
  vi.mocked(prisma.courseOffering.findMany).mockResolvedValue([
    { id: 'off-faculty', course: { name: 'الذكاء الاصطناعي', code: 'AI101' } },
  ] as never);

  const res = await getDashboard();
  expect(res.status).toBe(200);
  const body = (await res.json()) as {
    data: { agenda: { exams: { id: string; courseName: string | null; courseCode: string | null }[] } };
  };
  const byId = new Map(body.data.agenda.exams.map((e) => [e.id, e]));
  expect(byId.get('tpl-a')).toMatchObject({ courseName: 'الذكاء الاصطناعي', courseCode: 'AI101' });
  expect(byId.get('tpl-b')).toMatchObject({ courseName: 'الذكاء الاصطناعي', courseCode: 'AI101' });
  // exactly ONE fill statement, asking for the id once
  expect(vi.mocked(prisma.courseOffering.findMany)).toHaveBeenCalledTimes(1);
  const arg = vi.mocked(prisma.courseOffering.findMany).mock.calls[0]![0] as {
    where: { id: { in: string[] } };
  };
  expect(arg.where.id.in).toEqual(['off-faculty']);
});

it('enrolled-only templates need NO fallback fill', async () => {
  mockBaseDashboard();
  const { openAt, closeAt } = window();
  vi.mocked(prisma.examTemplate.findMany).mockResolvedValue([
    { id: 'tpl-enr', kind: 'QUIZ', title: 'اختبار مقرر', openAt, closeAt, offeringId: 'off-enrolled', facultyId: null, faculty: null },
    { id: 'tpl-null', kind: 'QUIZ', title: 'اختبار عام', openAt, closeAt, offeringId: null, facultyId: 'f1', faculty: { name: 'كلية العلوم' } },
  ] as never);
  vi.mocked(prisma.courseOffering.findMany).mockResolvedValue([] as never);

  const res = await getDashboard();
  expect(res.status).toBe(200);
  const body = (await res.json()) as {
    data: { agenda: { exams: { id: string; courseName: string | null; courseCode: string | null }[] } };
  };
  const byId = new Map(body.data.agenda.exams.map((e) => [e.id, e]));
  expect(byId.get('tpl-enr')).toMatchObject({ courseName: 'هندسة البرمجيات', courseCode: 'SE301' });
  expect(byId.get('tpl-null')).toMatchObject({ courseName: null, courseCode: null });
  // the 17-statement path: no extra fill when every template resolves
  // from the enrollment-derived map
  expect(vi.mocked(prisma.courseOffering.findMany)).not.toHaveBeenCalled();
});

it('fill failure surfaces the standard 500 INTERNAL envelope (pinned reality)', async () => {
  mockBaseDashboard();
  const { openAt, closeAt } = window();
  vi.mocked(prisma.examTemplate.findMany).mockResolvedValue([
    { id: 'tpl-fac', kind: 'QUIZ', title: 'اختبار كلية', openAt, closeAt, offeringId: 'off-faculty', facultyId: 'f1', faculty: { name: 'كلية العلوم' } },
  ] as never);
  vi.mocked(prisma.courseOffering.findMany).mockRejectedValue(new Error('fill boom') as never);

  const res = await getDashboard();
  // REALITY: the fill is unguarded, so a DB fault here fails the WHOLE
  // dashboard with the standard opaque 500 (no leak, consistent with
  // every other fan-out leg). Graceful degradation (dashboard 200 with
  // null course labels) is a product decision, not a crash bug — flagged
  // NEXT in the r382 evidence file. This pin locks the current envelope
  // so any future change is a deliberate, visible decision.
  expect(res.status).toBe(500);
  const body = (await res.json()) as { error: { code: string } };
  expect(body.error.code).toBe('INTERNAL');
});
