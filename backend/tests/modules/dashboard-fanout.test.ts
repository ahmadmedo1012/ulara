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
it('starts all 9 independent reads before waiting; attempts depend on templates, with no extra reads', async () => {
  vi.mocked(prisma.membership.findFirst).mockResolvedValue({ institutionId: 'inst-fanout' } as never);
  vi.mocked(prisma.studentProfile.findFirst).mockResolvedValue({ facultyId: 'f1', gpa: 3, totalXp: 7, level: 1, year: 2 } as never);
  vi.mocked(prisma.enrollment.findMany).mockResolvedValue([]);
  let release!: () => void;
  const barrier = new Promise<void>((r) => { release = r; });
  let allStarted!: () => void;
  const started = new Promise<void>((r) => { allStarted = r; });
  let n = 0;
  const delayed = (value: unknown) => (async () => { if (++n === 9) allStarted(); await barrier; return value; }) as never;
  vi.mocked(prisma.lecture.groupBy).mockImplementation(delayed([]));
  vi.mocked(prisma.attendanceRecord.groupBy).mockImplementation(delayed([]));
  vi.mocked(prisma.attendanceSession.count).mockImplementation(delayed(0));
  vi.mocked(prisma.assignment.findMany).mockImplementation(delayed([]));
  vi.mocked(prisma.assignment.count).mockImplementation(delayed(0));
  vi.mocked(prisma.liveSession.findMany).mockImplementation(delayed([]));
  vi.mocked(prisma.examTemplate.findMany).mockImplementation(delayed([{ id: 'e1', kind: 'QUIZ', title: 'Quiz', openAt: null, closeAt: null }]));
  vi.mocked(prisma.studentProfile.count).mockImplementation(delayed(0));
  vi.mocked(prisma.examAttempt.findMany).mockResolvedValue([]);
  const request = fetch(`${base}/api/v1/me/dashboard`, { headers: { authorization: `Bearer ${signAccessToken('student-fanout', Role.STUDENT, 'inst-fanout')}` } });
  try {
    await Promise.race([started, new Promise((_, reject) => setTimeout(() => reject(new Error('independent reads serialized')), 1500))]);
    expect(prisma.examAttempt.findMany).not.toHaveBeenCalled();
  } finally { release(); }
  const res = await request;
  expect(res.status).toBe(200);
  expect(((await res.json()) as { data: { kpi: unknown } }).data.kpi).toMatchObject({ courseCount: 0, pendingAssignmentsCount: 0, rank: 1 });
  expect(n).toBe(9);
  expect(prisma.examAttempt.findMany).toHaveBeenCalledTimes(1);
  expect(prisma.examAttempt.findMany).toHaveBeenCalledWith({ where: { studentId: 'student-fanout', templateId: { in: ['e1'] } }, select: { templateId: true, status: true } });
});
