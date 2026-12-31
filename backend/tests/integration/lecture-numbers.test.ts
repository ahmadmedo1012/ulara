/**
 * Offerings stored with 0-based lecture ordinals are shown as 1..n without a
 * write, and a number a teacher types lands on the scale they were shown.
 */
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { AddressInfo } from 'node:net';
import { Role } from '@prisma/client';

type Helpers = typeof import('./helpers.js');
type AppModule = typeof import('../../src/app.js');
type DbModule = typeof import('../../src/db.js');

let helpers: Helpers;
let prisma: DbModule['prisma'];
let baseUrl: string;
let server: ReturnType<ReturnType<AppModule['createApp']>['listen']>;

beforeAll(async () => {
  helpers = await import('./helpers.js');
  const appModule: AppModule = await import('../../src/app.js');
  prisma = (await import('../../src/db.js') as DbModule).prisma;
  server = appModule.createApp().listen(0);
  baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api/v1`;
});

afterAll(async () => {
  await new Promise<void>((resolve, reject) => server.close((err) => (err ? reject(err) : resolve())));
});

beforeEach(async () => {
  await helpers.truncateAll(prisma);
});

async function seedZeroBased() {
  const teacher = await helpers.seedUser({ role: Role.TEACHER });
  const student = await helpers.seedUser({ role: Role.STUDENT });
  const institution = await helpers.seedInstitution();
  await helpers.seedMembership(teacher.id, institution.id, Role.TEACHER);
  await helpers.seedMembership(student.id, institution.id, Role.STUDENT);
  const faculty = await prisma.faculty.create({ data: { name: 'كلية', city: 'طرابلس', institutionId: institution.id } });
  const department = await prisma.department.create({ data: { name: 'قسم', facultyId: faculty.id } });
  const course = await prisma.course.create({
    data: { code: `CS-${helpers.uniqueSuffix()}`, name: 'مقرر', departmentId: department.id, institutionId: institution.id },
  });
  const offering = await prisma.courseOffering.create({ data: { courseId: course.id, teacherId: teacher.id, term: '2026-SPRING' } });
  await prisma.enrollment.create({ data: { studentId: student.id, offeringId: offering.id, status: 'active' } });
  const lectures = [];
  for (const ordinal of [0, 1, 2]) {
    lectures.push(await prisma.lecture.create({
      data: { offeringId: offering.id, title: `محاضرة ${ordinal}`, ordinal, durationSec: 600, videoUrl: 'https://example.invalid/v.mp4' },
    }));
  }
  const get = async (path: string, userId: string, role: Role) => {
    const res = await fetch(`${baseUrl}${path}`, { headers: helpers.bearer(userId, role, institution.id) });
    expect(res.status).toBe(200);
    return (await res.json() as { data: any }).data;
  };
  const stored = async () =>
    (await prisma.lecture.findMany({ where: { offeringId: offering.id }, orderBy: { title: 'asc' } })).map((l) => l.ordinal);
  return { teacher, student, institution, offering, lectures, get, stored };
}

describe('lecture numbers for an offering stored from 0', () => {
  it('every student read shows 1..n and writes nothing', async () => {
    const w = await seedZeroBased();
    const list = await w.get(`/offerings/${w.offering.id}/lectures`, w.student.id, Role.STUDENT);
    expect(list.map((l: { ordinal: number }) => l.ordinal)).toEqual([1, 2, 3]);
    const full = await w.get(`/offerings/${w.offering.id}/full`, w.student.id, Role.STUDENT);
    expect(full.lectures.map((l: { ordinal: number }) => l.ordinal)).toEqual([1, 2, 3]);
    expect((await w.get(`/lectures/${w.lectures[0]!.id}`, w.student.id, Role.STUDENT)).ordinal).toBe(1);
    const start = await w.get('/me/resume', w.student.id, Role.STUDENT);
    expect(start).toMatchObject({ mode: 'start', lecture: { ordinal: 1 } });
    await prisma.watchEvent.create({
      data: { studentId: w.student.id, lectureId: w.lectures[1]!.id, watchedSec: 60, totalSec: 600 },
    });
    const resume = await w.get('/me/resume', w.student.id, Role.STUDENT);
    expect(resume).toMatchObject({ mode: 'continue', lecture: { ordinal: 2 } });
    expect(await w.stored()).toEqual([0, 1, 2]);
  });

  it('a number typed by the teacher means the number they were shown', async () => {
    const w = await seedZeroBased();
    const res = await fetch(`${baseUrl}/lectures/${w.lectures[2]!.id}`, {
      method: 'PATCH',
      headers: { ...helpers.bearer(w.teacher.id, Role.TEACHER, w.institution.id), 'content-type': 'application/json' },
      body: JSON.stringify({ ordinal: 1 }),
    });
    expect(res.status).toBe(200);
    expect((await res.json() as { data: { ordinal: number } }).data.ordinal).toBe(1);
    // Rows shown as 1 and 2 keep those numbers; the third now shares 1.
    expect(await w.stored()).toEqual([1, 2, 1]);
  });

  it('an edit and an append at the same moment do not share a number', async () => {
    for (let round = 0; round < 8; round++) {
      await helpers.truncateAll(prisma);
      const w = await seedZeroBased();
      const headers = { ...helpers.bearer(w.teacher.id, Role.TEACHER, w.institution.id), 'content-type': 'application/json' };
      const res = await Promise.all([
        fetch(`${baseUrl}/lectures/${w.lectures[0]!.id}`, { method: 'PATCH', headers, body: JSON.stringify({ ordinal: 1 }) }),
        fetch(`${baseUrl}/offerings/${w.offering.id}/lectures`, {
          method: 'POST', headers, body: JSON.stringify({ title: 'محاضرة 9', videoUrl: 'https://example.invalid/v.mp4' }),
        }),
      ]);
      expect(res.map((r) => r.status)).toEqual([200, 201]);
      expect(await w.stored()).toEqual([1, 2, 3, 4]);
    }
  });
});
