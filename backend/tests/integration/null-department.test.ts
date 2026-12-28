/** Courses and trainers with no academic department (migration 0011). Real DB and routes. */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { AddressInfo } from 'node:net';
import { Role } from '@prisma/client';

type Helpers = typeof import('./helpers.js');
let helpers: Helpers;
let prisma: typeof import('../../src/db.js')['prisma'];
let baseUrl: string;
let server: ReturnType<ReturnType<typeof import('../../src/app.js')['createApp']>['listen']>;
const w = {} as {
  admin: Record<string, string>; scopedAdmin: Record<string, string>; trainer: Record<string, string>;
  trainerId: string; studentId: string; offeringId: string; otherFacultyId: string;
};

const send = (method: string, path: string, auth: Record<string, string>, body?: unknown) =>
  fetch(`${baseUrl}/api/v1${path}`, {
    method,
    headers: { ...auth, 'content-type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
  });

beforeAll(async () => {
  helpers = await import('./helpers.js');
  const { createApp } = await import('../../src/app.js');
  prisma = (await import('../../src/db.js')).prisma;
  server = createApp().listen(0);
  baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  await helpers.truncateAll(prisma);

  const provider = await helpers.seedInstitution();
  const other = await helpers.seedInstitution();
  const member = async (institutionId: string, role: Role) => {
    const user = await helpers.seedUser({ role });
    const membership = await helpers.seedMembership(user.id, institutionId, role);
    return { user, membership, auth: helpers.bearer(user.id, role, institutionId) };
  };
  const trainer = await member(provider.id, Role.TEACHER);
  await prisma.teacherProfile.create({
    data: { userId: trainer.user.id, membershipId: trainer.membership.id, specialty: 'محاسبة' },
  });
  const course = await prisma.course.create({ data: { code: 'ND-1', name: 'محاسبة عملية', institutionId: provider.id } });
  await prisma.course.create({ data: { code: 'OTHER-1', name: 'محاسبة أخرى', institutionId: other.id } });
  const offering = await prisma.courseOffering.create({
    data: { courseId: course.id, teacherId: trainer.user.id, term: 'RUN-1', capacity: 5 },
  });
  const admin = await member(provider.id, Role.ADMIN);
  const scoped = await member(provider.id, Role.ADMIN);
  const faculty = await prisma.faculty.create({ data: { name: 'كلية', city: 'طرابلس', institutionId: provider.id } });
  await prisma.user.update({ where: { id: scoped.user.id }, data: { scopeFacultyId: faculty.id } });
  const student = await member(provider.id, Role.STUDENT);
  // The student is inside the scoped admin's faculty, so only the COURSE can refuse.
  const department = await prisma.department.create({ data: { name: 'قسم', facultyId: faculty.id } });
  await prisma.studentProfile.create({
    data: {
      userId: student.user.id, membershipId: student.membership.id, institutionId: provider.id,
      universityId: 'ND-S1', facultyId: faculty.id, departmentId: department.id,
    },
  });
  const otherFaculty = await prisma.faculty.create({ data: { name: 'أخرى', city: 'طرابلس', institutionId: other.id } });
  Object.assign(w, {
    admin: admin.auth, scopedAdmin: scoped.auth, trainer: trainer.auth,
    trainerId: trainer.user.id, studentId: student.user.id, offeringId: offering.id,
    otherFacultyId: otherFaculty.id,
  });
});
afterAll(async () => {
  await new Promise<void>((resolve, reject) => server.close((err) => (err ? reject(err) : resolve())));
});

describe('no academic department', () => {
  it('existing offerings default to private runs with no run status', async () => {
    const offering = await prisma.courseOffering.findUniqueOrThrow({ where: { id: w.offeringId } });
    expect(offering).toMatchObject({ visibility: 'PRIVATE', runStatus: null, startsAt: null, priceMillimes: null });
  });

  it('suggestions for a trainer with no department never reach other institutions', async () => {
    const res = await send('GET', `/admin/teachers/${w.trainerId}/suggestions`, w.admin);
    expect(res.status).toBe(200);
    const body = (await res.json()) as { data: { teacher?: unknown; suggestedCourses: unknown[] } };
    expect(body.data.suggestedCourses).toEqual([]);
    expect(JSON.stringify(body)).not.toContain('OTHER-1');
  });

  it('the trainer reads their own profile', async () => {
    const res = await send('GET', '/me/teacher-profile', w.trainer);
    expect(res.status).toBe(200);
    expect(((await res.json()) as { data: { department: string | null } }).data.department).toBeNull();
  });

  it('a trainer with no department cannot aim an exam at a faculty', async () => {
    const res = await send('POST', '/exams/templates', w.trainer, {
      facultyId: w.otherFacultyId, title: 'اختبار', questionIds: ['cjld2cjxh0000qzrmn831i7rn'],
    });
    expect(res.status).toBe(403);
  });

  it('a faculty-scoped admin gets no access to a course with no faculty; the provider admin does', async () => {
    const body = { studentId: w.studentId, offeringId: w.offeringId };
    expect((await send('POST', '/enrollments', w.scopedAdmin, body)).status).toBe(403);
    expect((await send('POST', '/enrollments', w.admin, body)).status).toBe(201);
  });
});
