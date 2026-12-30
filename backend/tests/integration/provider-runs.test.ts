/** A2: department-less course creation and course-run fields. Real DB and routes. */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { AddressInfo } from 'node:net';
import { Role } from '@prisma/client';

type Helpers = typeof import('./helpers.js');
let helpers: Helpers;
let prisma: typeof import('../../src/db.js')['prisma'];
let baseUrl: string;
let server: ReturnType<ReturnType<typeof import('../../src/app.js')['createApp']>['listen']>;
type Actor = Record<string, string>;
const w = {} as {
  center: Actor; scoped: Actor; university: Actor; foreign: Actor; trainerId: string;
  author: Actor; moderator: Actor; homeFacultyId: string; foreignFacultyId: string; otherCourseId: string; studentId: string;
};

const send = async (method: string, path: string, auth: Actor, body: unknown) => {
  const res = await fetch(`${baseUrl}/api/v1${path}`, {
    method,
    headers: { ...auth, 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
  return { status: res.status, body: (await res.json()) as { data: Record<string, unknown> } };
};

beforeAll(async () => {
  helpers = await import('./helpers.js');
  const { createApp } = await import('../../src/app.js');
  prisma = (await import('../../src/db.js')).prisma;
  server = createApp().listen(0);
  baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  await helpers.truncateAll(prisma);

  const kind = (code: string) =>
    prisma.institutionType.upsert({
      where: { code },
      update: {},
      create: { code, sector: 'TECHNICAL_VOCATIONAL_PROFESSIONAL', nameAr: code },
    });
  const center = await helpers.seedInstitution();
  const university = await helpers.seedInstitution();
  await prisma.institution.update({ where: { id: center.id }, data: { kindId: (await kind('VOCATIONAL_TRAINING_CENTER')).id } });
  await prisma.institution.update({ where: { id: university.id }, data: { kindId: (await kind('UNIVERSITY')).id } });
  const member = async (institutionId: string, role: Role) => {
    const user = await helpers.seedUser({ role });
    await helpers.seedMembership(user.id, institutionId, role);
    return { user, auth: helpers.bearer(user.id, role, institutionId) };
  };
  const scoped = await member(center.id, Role.ADMIN);
  const faculty = await prisma.faculty.create({ data: { name: 'وحدة', city: 'طرابلس', institutionId: center.id } });
  await prisma.user.update({ where: { id: scoped.user.id }, data: { scopeFacultyId: faculty.id } });
  Object.assign(w, {
    center: (await member(center.id, Role.ADMIN)).auth,
    scoped: scoped.auth,
    university: (await member(university.id, Role.ADMIN)).auth,
    foreign: (await member(university.id, Role.ADMIN)).auth,
    trainerId: (await member(center.id, Role.TEACHER)).user.id,
    studentId: (await member(center.id, Role.STUDENT)).user.id,
    author: (await member(center.id, Role.TEACHER)).auth,
  });
  const other = await prisma.faculty.create({ data: { name: 'أخرى', city: 'طرابلس', institutionId: center.id } });
  const department = await prisma.department.create({ data: { name: 'قسم', facultyId: other.id } });
  const foreignFaculty = await prisma.faculty.create({ data: { name: 'خارجية', city: 'طرابلس', institutionId: university.id } });
  w.otherCourseId = (
    await prisma.course.create({ data: { code: 'OF-1', name: 'مقرر', institutionId: center.id, departmentId: department.id } })
  ).id;
  w.homeFacultyId = faculty.id;
  w.foreignFacultyId = foreignFaculty.id;
  // Exam capabilities are explicit grants for an admin.
  const moderator = await member(center.id, Role.ADMIN);
  await prisma.userPermission.createMany({
    data: (['EXAMS_AUTHOR', 'EXAMS_MODERATE'] as const).map((capability) => ({ userId: moderator.user.id, capability })),
  });
  w.moderator = moderator.auth;
});
afterAll(async () => {
  await new Promise<void>((resolve, reject) => server.close((err) => (err ? reject(err) : resolve())));
});

describe('provider courses and runs', () => {
  const course = { code: 'PR-1', name: 'محاسبة عملية' };

  it('only a provider kind may omit the department, and not from a faculty scope', async () => {
    expect((await send('POST', '/courses', w.university, course)).status).toBe(400);
    expect((await send('POST', '/courses', w.scoped, course)).status).toBe(403);
    const made = await send('POST', '/courses', w.center, course);
    expect(made.status).toBe(201);
    expect(made.body.data.departmentId).toBeNull();
  });

  it('creates and updates a run, checking windows against the stored values', async () => {
    const { id: courseId } = await prisma.course.findFirstOrThrow({ where: { code: 'PR-1' } });
    const run = { courseId, teacherId: w.trainerId, term: 'RUN-1' };
    expect((await send('POST', '/offerings', w.center, { ...run, startsAt: '2027-02-02T09:00:00Z', endsAt: '2027-02-01T09:00:00Z' })).status).toBe(400);
    expect((await send('POST', '/offerings', w.scoped, run)).status).toBe(403);
    const made = await send('POST', '/offerings', w.center, {
      ...run, startsAt: '2027-02-02T09:00:00Z', deliveryMode: 'ONLINE', priceMillimes: 150000,
    });
    expect(made.status).toBe(201);
    expect(made.body.data).toMatchObject({ visibility: 'PRIVATE', runStatus: null, priceMillimes: 150000 });
    const path = `/offerings/${made.body.data.id as string}`;

    expect((await send('PATCH', path, w.center, { endsAt: '2027-02-01T09:00:00Z' })).status).toBe(400);
    for (const capacity of [0, 1.5, 10001, null]) {
      expect((await send('PATCH', path, w.center, { capacity })).status).toBe(400);
    }
    expect((await send('PATCH', path, w.center, {})).status).toBe(400);
    expect((await send('PATCH', path, w.foreign, { runStatus: 'OPEN' })).status).toBe(403);
    expect((await send('PATCH', path, w.scoped, { runStatus: 'OPEN' })).status).toBe(403);
    const updated = await send('PATCH', path, w.center, { runStatus: 'OPEN', priceMillimes: null });
    expect(updated.status).toBe(200);
    expect(updated.body.data).toMatchObject({ runStatus: 'OPEN', priceMillimes: null, deliveryMode: 'ONLINE' });
    expect(await prisma.auditLog.count({ where: { action: 'OFFERING_UPDATED' } })).toBe(1);
  });

  it('a faculty-scoped admin cannot open a run for another faculty', async () => {
    const run = { courseId: w.otherCourseId, teacherId: w.trainerId, term: 'RUN-X' };
    expect((await send('POST', '/offerings', w.scoped, run)).status).toBe(403);
    expect((await send('POST', '/offerings', w.center, run)).status).toBe(201);
  });

  it('cancelled and closed runs take no new seats; open ones do', async () => {
    const { id: offeringId } = await prisma.courseOffering.findFirstOrThrow({ where: { term: 'RUN-1' } });
    const body = { studentId: w.studentId, offeringId };
    const { claimSeat } = await import('../../src/lib/seats.js');
    for (const runStatus of ['CANCELLED', 'CLOSED'] as const) {
      await prisma.courseOffering.update({ where: { id: offeringId }, data: { runStatus } });
      expect((await send('POST', '/enrollments', w.center, body)).status).toBe(409);
      // The path invite codes take.
      await expect(prisma.$transaction((tx) => claimSeat(tx, w.studentId, offeringId))).rejects.toThrow();
    }
    expect(await prisma.enrollment.count({ where: { offeringId } })).toBe(0);
    await prisma.courseOffering.update({ where: { id: offeringId }, data: { runStatus: 'OPEN' } });
    expect((await send('POST', '/enrollments', w.center, body)).status).toBe(201);
  });

  it('an exam cannot target a faculty outside the author\'s institution', async () => {
    const template = (facultyId: string) => ({ facultyId, title: 'اختبار', questionIds: ['cku5r179b0002question000'] });
    const foreign = await send('POST', '/exams/templates', w.moderator, template(w.foreignFacultyId));
    expect(foreign.status).toBe(403);
    expect(JSON.stringify(foreign.body)).toContain('لا تنتمي إلى مؤسستك');
    // Control: own faculty passes the guard and fails later, on the unknown question.
    const control = await send('POST', '/exams/templates', w.moderator, template(w.homeFacultyId));
    expect(control.status).toBe(400);
    // Own institution, but this trainer has no profile, so no home faculty.
    const refused = await send('POST', '/exams/templates', w.author, template(w.homeFacultyId));
    expect(refused.status).toBe(403);
    expect(JSON.stringify(refused.body)).toContain('التي تنتمي إليها');
  });

  it('a moderator cannot clone or approve another institution\'s template', async () => {
    const theirs = await prisma.examTemplate.create({
      data: { facultyId: w.foreignFacultyId, title: 'خارجي', authorId: w.trainerId, status: 'PENDING_REVIEW' },
    });
    const path = `/exams/templates/${theirs.id}`;
    expect((await send('POST', `${path}/clone`, w.moderator, {})).status).toBe(404);
    expect((await send('POST', `${path}/moderate`, w.moderator, { approve: true })).status).toBe(404);
    expect((await prisma.examTemplate.findUniqueOrThrow({ where: { id: theirs.id } })).status).toBe('PENDING_REVIEW');
  });

  it('judges learners and trainers by their role in the run\'s institution', async () => {
    const { id: courseId } = await prisma.course.findFirstOrThrow({ where: { code: 'PR-1' } });
    const { institutionId } = await prisma.course.findUniqueOrThrow({ where: { id: courseId } });
    const person = async (account: Role, here: Role) => {
      const user = await helpers.seedUser({ role: account });
      await helpers.seedMembership(user.id, institutionId, here);
      return user.id;
    };
    const teacherAsLearner = await person(Role.TEACHER, Role.STUDENT);
    const staleAdminMembership = await person(Role.STUDENT, Role.TEACHER);
    const teacherWhoLearnsHere = await person(Role.TEACHER, Role.STUDENT);
    const adminWhoTeaches = await person(Role.ADMIN, Role.TEACHER);
    const run = (teacherId: string, term: string) => send('POST', '/offerings', w.center, { courseId, teacherId, term });

    // A membership never raises a student account, and a learner here cannot teach here.
    expect((await run(staleAdminMembership, 'D6-A')).status).toBe(400);
    expect((await run(teacherWhoLearnsHere, 'D6-B')).status).toBe(400);
    const made = await run(adminWhoTeaches, 'D6-C');
    expect(made.status).toBe(201);
    const offeringId = made.body.data.id as string;
    const enroll = (studentId: string) => send('POST', '/enrollments', w.center, { studentId, offeringId });
    expect((await enroll(teacherAsLearner)).status).toBe(201);
    expect((await enroll(w.trainerId)).status).toBe(400);

    const { consumeInvite } = await import('../../src/modules/invites/service.js');
    await prisma.inviteCode.create({
      data: { code: 'D6CODE', role: 'STUDENT', offeringId, maxUses: 5, createdById: adminWhoTeaches, expiresAt: new Date(Date.now() + 86_400_000) },
    });
    await expect(consumeInvite('D6CODE', teacherWhoLearnsHere)).resolves.toEqual({ enrolled: true });
    await expect(consumeInvite('D6CODE', w.trainerId)).rejects.toThrow();
    // An ADMIN membership on a teacher account falls back to least privilege
    // for the session, but it does not make the person a learner.
    const teacherWithAdminMembership = await person(Role.TEACHER, Role.ADMIN);
    expect((await enroll(teacherWithAdminMembership)).status).toBe(400);
    await expect(consumeInvite('D6CODE', teacherWithAdminMembership)).rejects.toThrow();
  });

  it('tells the course form when a department may be left out', async () => {
    const flag = async (auth: Actor) => {
      const res = await fetch(`${baseUrl}/api/v1/admin/courses`, { headers: auth });
      return ((await res.json()) as { meta: { departmentOptional: boolean } }).meta.departmentOptional;
    };
    expect(await flag(w.center)).toBe(true);
    expect(await flag(w.scoped)).toBe(false);
    expect(await flag(w.university)).toBe(false);
  });

  it('lists a course\'s runs only to staff who may edit them', async () => {
    const { id: courseId } = await prisma.course.findFirstOrThrow({ where: { code: 'PR-1' } });
    const get = (auth: Actor) => fetch(`${baseUrl}/api/v1/offerings/runs?courseId=${courseId}`, { headers: auth });
    expect((await get(w.foreign)).status).toBe(403);
    expect((await get(w.scoped)).status).toBe(403);
    expect((await get(w.author)).status).toBe(403);
    const res = await get(w.center);
    expect(res.status).toBe(200);
    const { data } = (await res.json()) as { data: Array<{ term: string; enrolled: number; runStatus: string | null }> };
    expect(data.find((r) => r.term === 'RUN-1')).toMatchObject({ enrolled: 1, runStatus: 'OPEN' });
  });

  it('draft runs take no seats; the registration window binds self-registration only', async () => {
    const { id: offeringId, course } = await prisma.courseOffering.findFirstOrThrow({
      where: { term: 'RUN-1' },
      select: { id: true, course: { select: { institutionId: true } } },
    });
    const { claimSeat } = await import('../../src/lib/seats.js');
    const { validateInvitePublic } = await import('../../src/modules/invites/service.js');
    const member = await helpers.seedUser({ role: Role.STUDENT });
    await helpers.seedMembership(member.id, course.institutionId, Role.STUDENT);
    const day = 86_400_000;
    await prisma.inviteCode.create({
      data: { code: 'WINDOW', role: 'STUDENT', offeringId, maxUses: 5, createdById: w.trainerId, expiresAt: new Date(Date.now() + day) },
    });
    const claim = () => prisma.$transaction((tx) => claimSeat(tx, member.id, offeringId));
    const set = (data: object) => prisma.courseOffering.update({ where: { id: offeringId }, data });
    const enroll = () => send('POST', '/enrollments', w.center, { studentId: member.id, offeringId });

    await set({ runStatus: 'DRAFT' });
    expect((await enroll()).status).toBe(409);
    await expect(validateInvitePublic('WINDOW', 'STUDENT')).rejects.toThrow('مسودة');
    for (const window of [
      { registrationOpensAt: new Date(Date.now() + day), registrationClosesAt: null },
      { registrationOpensAt: null, registrationClosesAt: new Date(Date.now() - day) },
    ]) {
      await set({ runStatus: 'OPEN', ...window });
      await expect(claim()).rejects.toThrow('التسجيل');
      await expect(validateInvitePublic('WINDOW', 'STUDENT')).rejects.toThrow('التسجيل');
    }
    // Staff may still add someone outside the window.
    expect((await enroll()).status).toBe(201);
    await set({ registrationClosesAt: null });
    await expect(validateInvitePublic('WINDOW', 'STUDENT')).resolves.toMatchObject({ valid: true });
  });

  it('changes capacity, but never below the trainees holding a seat', async () => {
    const courseId = (await prisma.course.create({ data: { code: 'CAP-1', name: 'سعة', institutionId: (await prisma.course.findUniqueOrThrow({ where: { id: w.otherCourseId } })).institutionId } })).id;
    const run = await prisma.courseOffering.create({ data: { courseId, teacherId: w.trainerId, term: 'دفعة السعة', capacity: 40 } });
    const second = (await helpers.seedUser({ role: Role.STUDENT })).id;
    const gone = (await helpers.seedUser({ role: Role.STUDENT })).id;
    await prisma.enrollment.createMany({
      data: [
        { offeringId: run.id, studentId: w.studentId },
        { offeringId: run.id, studentId: second },
        { offeringId: run.id, studentId: gone, status: 'dropped' },
      ],
    });
    const path = `/offerings/${run.id}`;
    expect((await send('PATCH', path, w.center, { capacity: 1 })).status).toBe(409);
    expect((await prisma.courseOffering.findUniqueOrThrow({ where: { id: run.id } })).capacity).toBe(40);
    expect((await send('PATCH', path, w.center, { capacity: 2 })).status).toBe(200);
    expect((await prisma.courseOffering.findUniqueOrThrow({ where: { id: run.id } })).capacity).toBe(2);
  });
});
