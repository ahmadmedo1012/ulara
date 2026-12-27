/** A re-saved roll call must not erase what the sheet cannot see: the history
 *  of a student no longer on the roster, and saved notes. Real DB and routes. */
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { AddressInfo } from 'node:net';
import { Role } from '@prisma/client';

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

describe('POST /teacher/offerings/:id/attendance on a saved date', () => {
  it('keeps unsubmitted students and saved notes, and still updates statuses', async () => {
    const teacher = await helpers.seedUser({ role: Role.TEACHER });
    const [a, b] = [await helpers.seedUser({ role: Role.STUDENT }), await helpers.seedUser({ role: Role.STUDENT })];
    const institution = await helpers.seedInstitution();
    await helpers.seedMembership(teacher.id, institution.id, Role.TEACHER);
    const faculty = await prisma.faculty.create({ data: { name: 'كلية', city: 'طرابلس', institutionId: institution.id } });
    const department = await prisma.department.create({ data: { name: 'قسم', facultyId: faculty.id } });
    const course = await prisma.course.create({
      data: { code: `RC-${helpers.uniqueSuffix()}`, name: 'مقرر', departmentId: department.id, institutionId: institution.id },
    });
    const offering = await prisma.courseOffering.create({ data: { courseId: course.id, teacherId: teacher.id, term: '2026-SPRING' } });
    for (const s of [a, b]) {
      await prisma.enrollment.create({ data: { studentId: s.id, offeringId: offering.id, status: 'active', progressPct: 0 } });
    }
    const save = (records: unknown[]) => fetch(`${baseUrl}/api/v1/teacher/offerings/${offering.id}/attendance`, {
      method: 'POST',
      headers: { ...helpers.bearer(teacher.id, Role.TEACHER, institution.id), 'content-type': 'application/json' },
      body: JSON.stringify({ date: '2026-03-01T00:00:00.000Z', records }),
    });

    expect((await save([
      { studentId: a.id, status: 'ABSENT', notes: 'بلا عذر' },
      { studentId: b.id, status: 'LATE' },
    ])).status).toBe(200);
    expect((await save([{ studentId: a.id, status: 'EXCUSED' }])).status).toBe(200);

    const topicAfter = async (topic?: string) => {
      const res = await fetch(`${baseUrl}/api/v1/teacher/offerings/${offering.id}/attendance`, {
        method: 'POST',
        headers: { ...helpers.bearer(teacher.id, Role.TEACHER, institution.id), 'content-type': 'application/json' },
        body: JSON.stringify({ date: '2026-03-01T00:00:00.000Z', topic, records: [{ studentId: a.id, status: 'EXCUSED' }] }),
      });
      expect(res.status).toBe(200);
      return (await prisma.attendanceSession.findFirstOrThrow({ where: { offeringId: offering.id } })).topic;
    };
    expect(await topicAfter('الطبقة الثالثة')).toBe('الطبقة الثالثة');
    expect(await topicAfter(undefined)).toBe('الطبقة الثالثة');
    expect(await topicAfter('')).toBeNull();

    const rows = await prisma.attendanceRecord.findMany({ where: { session: { offeringId: offering.id } } });
    const of = (id: string) => rows.find((r) => r.studentId === id);
    expect(rows).toHaveLength(2);
    expect(of(a.id)).toMatchObject({ status: 'EXCUSED', notes: 'بلا عذر' });
    expect(of(b.id)).toMatchObject({ status: 'LATE' });
  });

  it('turns a lecture-watch session into a normal one, even when the sheet echoes the note', async () => {
    const teacher = await helpers.seedUser({ role: Role.TEACHER });
    const [a, b] = [await helpers.seedUser({ role: Role.STUDENT }), await helpers.seedUser({ role: Role.STUDENT })];
    const institution = await helpers.seedInstitution();
    await helpers.seedMembership(teacher.id, institution.id, Role.TEACHER);
    const faculty = await prisma.faculty.create({ data: { name: 'كلية', city: 'طرابلس', institutionId: institution.id } });
    const department = await prisma.department.create({ data: { name: 'قسم', facultyId: faculty.id } });
    const course = await prisma.course.create({
      data: { code: `RC-${helpers.uniqueSuffix()}`, name: 'مقرر', departmentId: department.id, institutionId: institution.id },
    });
    const offering = await prisma.courseOffering.create({ data: { courseId: course.id, teacherId: teacher.id, term: '2026-SPRING' } });
    for (const s of [a, b]) {
      await prisma.enrollment.create({ data: { studentId: s.id, offeringId: offering.id, status: 'active', progressPct: 0 } });
    }
    const save = (records: unknown[]) => fetch(`${baseUrl}/api/v1/teacher/offerings/${offering.id}/attendance`, {
      method: 'POST',
      headers: { ...helpers.bearer(teacher.id, Role.TEACHER, institution.id), 'content-type': 'application/json' },
      body: JSON.stringify({ date: '2026-03-01T00:00:00.000Z', records }),
    });

    const { AUTO_ATTENDANCE_NOTE, sessionsCountingFor } = await import('../../src/lib/risk.js');
    const session = await prisma.attendanceSession.create({ data: { offeringId: offering.id, date: new Date('2026-03-01T00:00:00.000Z') } });
    await prisma.attendanceRecord.create({ data: { sessionId: session.id, studentId: a.id, status: 'PRESENT', notes: AUTO_ATTENDANCE_NOTE } });
    const countsForB = () => prisma.attendanceSession.count({ where: { offeringId: offering.id, ...sessionsCountingFor(b.id) } });
    expect(await countsForB()).toBe(0);

    // b enrolled later, so the roll call that day holds the watcher only.
    expect((await save([{ studentId: a.id, status: 'ABSENT', notes: AUTO_ATTENDANCE_NOTE }])).status).toBe(200);
    expect(await countsForB()).toBe(1);
    expect((await prisma.attendanceRecord.findFirstOrThrow({ where: { sessionId: session.id } })).notes).toBeNull();
  });
});
