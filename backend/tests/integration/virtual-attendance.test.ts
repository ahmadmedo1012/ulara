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
      data: { offeringId: offering.id, date: new Date('2026-03-01T00:00:00.000Z'), records: { create: { studentId: watcher.id, status: 'PRESENT' } } },
    });
    await prisma.attendanceSession.create({
      data: { offeringId: offering.id, date: new Date('2026-03-02T00:00:00.000Z'), records: { create: { studentId: watcher.id, status: 'PRESENT', notes: AUTO_ATTENDANCE_NOTE } } },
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
  });
});
