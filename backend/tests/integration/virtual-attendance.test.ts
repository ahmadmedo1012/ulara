/** A session created by one student's lecture watch must not count against
 *  classmates: the ledger and the dashboard figure. Real DB and routes. */
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { AddressInfo } from 'node:net';
import { Role } from '@prisma/client';
import { AUTO_ATTENDANCE_NOTE } from '../../src/lib/risk.js';

type Helpers = typeof import('./helpers.js');
let helpers: Helpers;
let prisma: typeof import('../../src/db.js')['prisma'];
let baseUrl: string;
let server: ReturnType<ReturnType<typeof import('../../src/app.js')['createApp']>['listen']>;

beforeAll(async () => {
  helpers = await import('./helpers.js');
  const { createApp } = await import('../../src/app.js');
  prisma = (await import('../../src/db.js')).prisma;
  server = createApp().listen(0);
  baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});
afterAll(async () => {
  await new Promise<void>((resolve, reject) => server.close((err) => (err ? reject(err) : resolve())));
});
beforeEach(async () => { await helpers.truncateAll(prisma); });

const daysAgo = (n: number) => new Date(Math.floor(Date.now() / 86_400_000 - n) * 86_400_000);

describe('lecture-watch attendance sessions', () => {
  it('count for the watcher only; roll-call sessions count for everyone', async () => {
    const teacher = await helpers.seedUser({ role: Role.TEACHER });
    const [watcher, other] = [await helpers.seedUser({ role: Role.STUDENT }), await helpers.seedUser({ role: Role.STUDENT })];
    const institution = await helpers.seedInstitution();
    await helpers.seedMembership(teacher.id, institution.id, Role.TEACHER);
    const faculty = await prisma.faculty.create({ data: { name: 'كلية', city: 'طرابلس', institutionId: institution.id } });
    const department = await prisma.department.create({ data: { name: 'قسم', facultyId: faculty.id } });
    const course = await prisma.course.create({
      data: { code: `VA-${helpers.uniqueSuffix()}`, name: 'مقرر', departmentId: department.id, institutionId: institution.id },
    });
    const offering = await prisma.courseOffering.create({ data: { courseId: course.id, teacherId: teacher.id, term: '2026-SPRING' } });
    for (const s of [watcher, other]) {
      const membership = await helpers.seedMembership(s.id, institution.id, Role.STUDENT);
      await prisma.studentProfile.create({ data: { userId: s.id, membershipId: membership.id, institutionId: institution.id, facultyId: faculty.id, departmentId: department.id, universityId: `U-${helpers.uniqueSuffix()}`, year: 2 } });
      await prisma.enrollment.create({ data: { studentId: s.id, offeringId: offering.id, status: 'active', progressPct: 0 } });
    }
    // One roll call (watcher present, other has no record) and one watch session.
    await prisma.attendanceSession.create({
      data: { offeringId: offering.id, date: daysAgo(3), records: { create: { studentId: watcher.id, status: 'PRESENT' } } },
    });
    await prisma.attendanceSession.create({
      data: { offeringId: offering.id, date: daysAgo(2), records: { create: { studentId: watcher.id, status: 'PRESENT', notes: AUTO_ATTENDANCE_NOTE } } },
    });

    const read = async (id: string, path: string) => {
      const res = await fetch(`${baseUrl}/api/v1${path}`, { headers: helpers.bearer(id, Role.STUDENT, institution.id) });
      expect(res.status).toBe(200);
      return ((await res.json()) as { data: never }).data;
    };
    const rosterRes = await fetch(`${baseUrl}/api/v1/teacher/offerings/${offering.id}/students`, {
      headers: helpers.bearer(teacher.id, Role.TEACHER, institution.id),
    });
    expect(rosterRes.status).toBe(200);
    const roster = ((await rosterRes.json()) as { data: Array<{ studentId: string; attendancePct: number }> }).data;
    expect(Object.fromEntries(roster.map((r) => [r.studentId, r.attendancePct]))).toEqual({ [watcher.id]: 100, [other.id]: 0 });
    const ledger = `/offerings/${offering.id}/attendance`;
    expect(await read(watcher.id, ledger)).toHaveLength(2);
    expect(await read(other.id, ledger)).toHaveLength(1);
    expect((await read(watcher.id, '/me/dashboard') as { kpi: { attendancePct: number } }).kpi.attendancePct).toBe(100);
    expect((await read(other.id, '/me/dashboard') as { kpi: { attendancePct: number } }).kpi.attendancePct).toBe(0);

    // Rollups: two recorded PRESENT plus other's one unrecorded absence.
    const quality = await helpers.seedUser({ role: Role.QUALITY });
    await helpers.seedMembership(quality.id, institution.id, Role.QUALITY);
    const owner = await helpers.seedUser({ role: Role.OWNER });
    const get = async (id: string, role: Role, path: string) => {
      const res = await fetch(`${baseUrl}/api/v1${path}`, { headers: helpers.bearer(id, role, institution.id) });
      expect(res.status, path).toBe(200);
      return ((await res.json()) as { data: any }).data;
    };
    expect((await get(quality.id, Role.QUALITY, '/quality/overview')).attendance).toEqual({ PRESENT: 2, ABSENT: 1 });
    const engagement = (await get(quality.id, Role.QUALITY, '/quality/engagement')).attendance;
    expect(engagement.total).toBe(3);
    expect(Math.round(engagement.absentRate)).toBe(33);
    expect((await get(quality.id, Role.QUALITY, '/quality/courses?metric=attendance'))[0].metrics.attendanceRate).toBe(67);
    const teaching = await get(teacher.id, Role.TEACHER, '/teacher/dashboard');
    expect(teaching.kpi.attendancePct).toBe(67);
    const weeks = teaching.trend.map((w: { attendancePct: number | null }) => w.attendancePct).filter((v: number | null) => v !== null);
    expect(weeks.length).toBeGreaterThan(0);
    expect(weeks).not.toContain(100);
    const months = (await get(owner.id, Role.OWNER, '/owner/education')).attendanceTrend;
    expect(months.reduce((n: number, m: { samples: number }) => n + m.samples, 0)).toBe(3);

    // A late mark is half credit everywhere and an excused one leaves the
    // count; the roster's absence figure includes the unmarked session.
    await prisma.attendanceSession.create({
      data: { offeringId: offering.id, date: daysAgo(1), records: { create: [
        { studentId: watcher.id, status: 'LATE' }, { studentId: other.id, status: 'EXCUSED' },
      ] } },
    });
    const after = (await get(owner.id, Role.OWNER, '/owner/education')).attendanceTrend
      .filter((m: { samples: number }) => m.samples > 0);
    const samples = after.reduce((n: number, m: { samples: number }) => n + m.samples, 0);
    expect(samples).toBe(4);
    if (after.length === 1) expect(after[0].attendancePct).toBe(63); // (2 + 0.5) / 4
    const updated = await get(teacher.id, Role.TEACHER, `/teacher/offerings/${offering.id}/students`);
    expect(Object.fromEntries(updated.map((r: { studentId: string; absences: number }) => [r.studentId, r.absences])))
      .toEqual({ [watcher.id]: 0, [other.id]: 1 });
  });
});
