/** Learners apply for a course run; the provider decides; a full run queues. Real DB and routes. */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { AddressInfo } from 'node:net';
import { Role } from '@prisma/client';

type Helpers = typeof import('./helpers.js');
let helpers: Helpers;
let prisma: typeof import('../../src/db.js')['prisma'];
let baseUrl: string;
let server: ReturnType<ReturnType<typeof import('../../src/app.js')['createApp']>['listen']>;
type Actor = Record<string, string>;
type Learner = { id: string; auth: Actor };
const w = {} as { admin: Actor; otherAdmin: Actor; courseId: string; teacherId: string; institutionId: string; learners: Learner[]; outsider: Learner };
let terms = 0;

const send = async (method: string, path: string, auth: Actor, body?: unknown) => {
  const res = await fetch(`${baseUrl}/api/v1${path}`, {
    method,
    headers: { ...auth, 'content-type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
  });
  return { status: res.status, body: (await res.json()) as { data: any } };
};
const newRun = async (extra: Record<string, unknown> = {}) =>
  (await prisma.courseOffering.create({
    data: { courseId: w.courseId, teacherId: w.teacherId, term: `دفعة ${++terms}`, capacity: 1, runStatus: 'OPEN', visibility: 'PUBLIC', ...extra },
  })).id;
const apply = (learner: Learner, offeringId: string) => send('POST', '/applications', learner.auth, { offeringId });
const seats = (offeringId: string) => prisma.enrollment.count({ where: { offeringId, status: 'active' } });

beforeAll(async () => {
  helpers = await import('./helpers.js');
  const { createApp } = await import('../../src/app.js');
  prisma = (await import('../../src/db.js')).prisma;
  server = createApp().listen(0);
  baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  await helpers.truncateAll(prisma);

  const member = async (institutionId: string, role: Role): Promise<Learner> => {
    const user = await helpers.seedUser({ role });
    await helpers.seedMembership(user.id, institutionId, role);
    return { id: user.id, auth: helpers.bearer(user.id, role, institutionId) };
  };
  const provider = await helpers.seedInstitution();
  const other = await helpers.seedInstitution();
  const course = await prisma.course.create({ data: { code: 'S-1', name: 'السلامة', institutionId: provider.id } });
  Object.assign(w, {
    institutionId: provider.id,
    courseId: course.id,
    teacherId: (await member(provider.id, Role.TEACHER)).id,
    admin: (await member(provider.id, Role.ADMIN)).auth,
    otherAdmin: (await member(other.id, Role.ADMIN)).auth,
    outsider: await member(other.id, Role.STUDENT),
    learners: [] as Learner[],
  });
  for (let i = 0; i < 4; i++) w.learners.push(await member(provider.id, Role.STUDENT));
});
afterAll(async () => {
  await new Promise<void>((resolve, reject) => server.close((err) => (err ? reject(err) : resolve())));
});

describe('course run applications', () => {
  it('queues a full run in order, and only an approval takes the seat', async () => {
    const [a, b, c] = w.learners as [Learner, Learner, Learner];
    const run = await newRun();
    const first = await apply(a, run);
    expect([first.status, first.body.data.status, first.body.data.position]).toEqual([201, 'PENDING', null]);
    expect(await seats(run)).toBe(0);
    expect((await apply(a, run)).status).toBe(409);

    expect((await send('POST', `/applications/${first.body.data.id}/approve`, w.admin)).status).toBe(200);
    expect(await seats(run)).toBe(1);
    expect((await send('POST', `/applications/${first.body.data.id}/approve`, w.admin)).status).toBe(409);
    expect(await prisma.notification.count({ where: { userId: a.id } })).toBe(1);

    const second = await apply(b, run);
    const third = await apply(c, run);
    expect([second.body.data.status, second.body.data.position, third.body.data.position]).toEqual(['WAITLISTED', 1, 2]);
    // No seat: the approval is refused and the place in the queue is kept.
    expect((await send('POST', `/applications/${second.body.data.id}/approve`, w.admin)).status).toBe(409);
    expect((await prisma.runApplication.findUniqueOrThrow({ where: { id: second.body.data.id } })).status).toBe('WAITLISTED');

    // Leaving and coming back goes to the end of the queue.
    expect((await send('POST', `/applications/${second.body.data.id}/cancel`, b.auth)).status).toBe(200);
    expect((await apply(b, run)).body.data.position).toBe(2);
    const queue = await send('GET', `/applications?offeringId=${run}`, w.admin);
    expect(queue.body.data.map((r: { student: { id: string } }) => r.student.id)).toEqual([c.id, b.id]);
  });

  it('does not let a newcomer pass the queue when a seat frees up', async () => {
    const [a, b, c] = w.learners as [Learner, Learner, Learner];
    const run = await newRun();
    await prisma.enrollment.create({ data: { offeringId: run, studentId: a.id } });
    await apply(b, run);
    await prisma.enrollment.deleteMany({ where: { offeringId: run } });
    expect((await apply(c, run)).body.data.status).toBe('WAITLISTED');
    const listed = (await send('GET', '/applications/runs', c.auth)).body.data.find((r: { id: string }) => r.id === run);
    expect([listed.full, listed.application.status]).toEqual([true, 'WAITLISTED']);
  });

  it('drops an application out of the queue when staff seat the learner directly', async () => {
    const [a, b, c] = w.learners as [Learner, Learner, Learner];
    const run = await newRun({ capacity: 3 });
    await prisma.enrollment.createMany({ data: [w.learners[3]!.id].map((studentId) => ({ offeringId: run, studentId })) });
    await apply(a, run);
    await prisma.courseOffering.update({ where: { id: run }, data: { capacity: 1 } });
    await apply(b, run);
    await prisma.courseOffering.update({ where: { id: run }, data: { capacity: 3 } });
    expect((await send('POST', '/enrollments', w.admin, { studentId: b.id, offeringId: run })).status).toBe(201);
    expect((await prisma.runApplication.findFirstOrThrow({ where: { offeringId: run, studentId: b.id } })).status).toBe('APPROVED');
    // Nobody is left waiting, so the next applicant is not queued behind a seated learner.
    expect((await apply(c, run)).body.data.status).toBe('PENDING');
  });

  it('gives the last seat once when two approvals race', async () => {
    const [a, b] = w.learners as [Learner, Learner];
    const run = await newRun();
    const ids = [(await apply(a, run)).body.data.id, (await apply(b, run)).body.data.id];
    const race = await Promise.all(ids.map((id) => send('POST', `/applications/${id}/approve`, w.admin)));
    expect(race.map((r) => r.status).sort()).toEqual([200, 409]);
    expect(await seats(run)).toBe(1);
  });

  it('keeps a rejection, and another institution out', async () => {
    const [a, b] = w.learners as [Learner, Learner];
    const run = await newRun();
    const id = (await apply(a, run)).body.data.id;
    expect((await send('GET', `/applications?offeringId=${run}`, w.otherAdmin)).status).toBe(403);
    expect((await send('POST', `/applications/${id}/approve`, w.otherAdmin)).status).toBe(403);
    expect((await send('POST', `/applications/${id}/approve`, b.auth)).status).toBe(403);
    expect((await send('POST', `/applications/${id}/cancel`, b.auth)).status).toBe(404);
    expect((await apply(w.outsider, run)).status).toBe(404);
    expect((await send('GET', '/applications/runs', w.outsider.auth)).body.data).toEqual([]);
    expect((await send('POST', `/applications/${id}/reject`, w.admin)).status).toBe(200);
    const notice = await prisma.notification.findFirstOrThrow({ where: { userId: a.id }, orderBy: { createdAt: 'desc' } });
    expect(notice.link).toBe('/student/open-runs');
    expect((await apply(a, run)).status).toBe(409);
    expect(await seats(run)).toBe(0);
  });

  it('lets the admin see and change who may apply', async () => {
    const run = await newRun({ visibility: 'PRIVATE' });
    expect((await send('PATCH', `/offerings/${run}`, w.admin, { visibility: 'PUBLIC' })).status).toBe(200);
    const rows = (await send('GET', `/offerings/runs?courseId=${w.courseId}`, w.admin)).body.data;
    expect(rows.find((r: { id: string }) => r.id === run).visibility).toBe('PUBLIC');
  });

  it('tells the admin how many applications wait on each run', async () => {
    const [a, b] = w.learners as [Learner, Learner];
    const run = await newRun();
    const id = (await apply(a, run)).body.data.id;
    await apply(b, run);
    const count = async () =>
      (await send('GET', `/offerings/runs?courseId=${w.courseId}`, w.admin)).body.data.find((r: { id: string }) => r.id === run).applications;
    expect(await count()).toBe(2);
    await send('POST', `/applications/${id}/reject`, w.admin);
    expect(await count()).toBe(1);
  });

  it('takes applications only for an open, listed run inside its window', async () => {
    const a = w.learners[0]!;
    const hidden = await newRun({ visibility: 'PRIVATE' });
    const unlisted = await newRun({ visibility: 'UNLISTED' });
    const draft = await newRun({ runStatus: 'DRAFT' });
    const early = await newRun({ registrationOpensAt: new Date(Date.now() + 86_400_000) });
    const over = await newRun({ endsAt: new Date(Date.now() - 86_400_000) });
    const statuses = [];
    for (const run of [hidden, unlisted, draft, early, over]) statuses.push((await apply(a, run)).status);
    expect(statuses).toEqual([404, 201, 409, 409, 409]);
    const listed = (await send('GET', '/applications/runs', a.auth)).body.data.map((r: { id: string }) => r.id);
    for (const run of [hidden, unlisted, draft, early, over]) expect(listed).not.toContain(run);
  });

  it('tells trainees and applicants once when a run is cancelled, and keeps the queue', async () => {
    const [a, b, c] = w.learners as [Learner, Learner, Learner];
    const run = await newRun();
    const first = (await apply(a, run)).body.data.id;
    await send('POST', `/applications/${first}/approve`, w.admin);
    await apply(b, run);
    const gone = (await apply(c, run)).body.data.id;
    await send('POST', `/applications/${gone}/cancel`, c.auth);
    const told = () => prisma.notification.findMany({ where: { title: 'أُلغيت الدورة' }, orderBy: { link: 'asc' }, select: { userId: true, link: true } });

    expect((await send('PATCH', `/offerings/${run}`, w.admin, { runStatus: 'CANCELLED' })).status).toBe(200);
    expect(await told()).toEqual([
      { userId: a.id, link: `/student/courses/${run}` },
      { userId: b.id, link: '/student/open-runs' },
      { userId: w.teacherId, link: '/teacher/attendance' },
    ]);
    expect((await send('PATCH', `/offerings/${run}`, w.admin, { runStatus: 'CANCELLED' })).status).toBe(200);
    expect(await told()).toHaveLength(3);
    expect((await prisma.runApplication.findFirstOrThrow({ where: { offeringId: run, studentId: b.id } })).status).toBe('WAITLISTED');
    const mine = (await send('GET', '/applications/me', b.auth)).body.data.find((r: { offeringId: string }) => r.offeringId === run);
    expect(mine.offering.runStatus).toBe('CANCELLED');
  });

  it('tells a learner once when staff add them directly, as a run at a training provider', async () => {
    const d = w.learners[3]!;
    const kind = await prisma.institutionType.upsert({
      where: { code: 'VOCATIONAL_TRAINING_CENTER' },
      update: {},
      create: { code: 'VOCATIONAL_TRAINING_CENTER', nameAr: 'مركز', sector: 'TECHNICAL_VOCATIONAL_PROFESSIONAL' },
    });
    const addTo = async (kindId: string | null) => {
      await prisma.institution.update({ where: { id: w.institutionId }, data: { kindId } });
      // The create-run form sends no status.
      const run = await newRun({ runStatus: null });
      const add = () => send('POST', '/enrollments', w.admin, { studentId: d.id, offeringId: run });
      expect((await add()).status).toBe(201);
      expect((await add()).status).toBe(409);
      return prisma.notification.findMany({ where: { userId: d.id, link: `/student/courses/${run}` }, select: { title: true, body: true } });
    };
    expect(await addTo(kind.id)).toEqual([{ title: 'أُضفت إلى دورة', body: 'السلامة' }]);
    expect(await addTo(null)).toEqual([{ title: 'أُضفت إلى مقرر', body: 'السلامة' }]);
  });

  it('lets an approved learner give the seat back before the run starts, and only then', async () => {
    const [a, b, c] = w.learners as [Learner, Learner, Learner];
    const soon = new Date(Date.now() + 86_400_000);
    const run = await newRun({ startsAt: soon });
    const id = (await apply(a, run)).body.data.id;
    const withdraw = (learner: Learner, application = id) => send('POST', `/applications/${application}/withdraw`, learner.auth);
    const mine = async () =>
      (await send('GET', '/applications/me', a.auth)).body.data.find((r: { offeringId: string }) => r.offeringId === run);

    expect((await withdraw(a)).status).toBe(409); // still pending: that is a cancel
    await send('POST', `/applications/${id}/approve`, w.admin);
    const waiting = (await apply(b, run)).body.data.id;
    expect((await withdraw(c)).status).toBe(404);
    expect((await mine()).canWithdraw).toBe(true);

    await prisma.courseOffering.update({ where: { id: run }, data: { startsAt: new Date(Date.now() - 1000) } });
    expect((await mine()).canWithdraw).toBe(false);
    expect((await withdraw(a)).status).toBe(409);
    // A refusal leaves both the seat and the approval in place.
    expect([await seats(run), (await mine()).status]).toEqual([1, 'APPROVED']);

    await prisma.courseOffering.update({ where: { id: run }, data: { startsAt: soon } });
    expect((await withdraw(a)).status).toBe(200);
    expect([await seats(run), (await mine()).status]).toEqual([0, 'CANCELLED']);
    expect((await withdraw(a)).status).toBe(409);
    // Nobody is promoted; the provider decides, and the leaver queues behind.
    expect((await prisma.runApplication.findUniqueOrThrow({ where: { id: waiting } })).status).toBe('WAITLISTED');
    expect((await apply(a, run)).body.data.position).toBe(2);
    expect(await prisma.auditLog.count({ where: { action: 'RUN_SEAT_WITHDRAWN', resourceId: id } })).toBe(1);
    // One notice, to this provider's admin only; refused withdrawals told nobody.
    const told = await prisma.notification.findMany({ where: { title: 'انسحاب من دورة' }, select: { userId: true, link: true } });
    const admins = await prisma.membership.findMany({ where: { institutionId: w.institutionId, role: Role.ADMIN }, select: { userId: true } });
    expect(told).toEqual(admins.map((m) => ({ userId: m.userId, link: '/admin/courses' })));
    expect(admins).toHaveLength(1);
  });

  it('keeps the seat once anything is recorded on the learner', async () => {
    const a = w.learners[0]!;
    const run = await newRun();
    const id = (await apply(a, run)).body.data.id;
    await send('POST', `/applications/${id}/approve`, w.admin);
    await prisma.attendanceSession.create({
      data: { offeringId: run, date: new Date(), records: { create: { studentId: a.id, status: 'PRESENT' } } },
    });
    expect((await send('POST', `/applications/${id}/withdraw`, a.auth)).status).toBe(409);
    expect(await seats(run)).toBe(1);
  });

  it('keeps the seat once the learner has handed work in or been graded, even with no start date', async () => {
    const a = w.learners[0]!;
    const run = await newRun();
    const id = (await apply(a, run)).body.data.id;
    await send('POST', `/applications/${id}/approve`, w.admin);
    const withdraw = async () => (await send('POST', `/applications/${id}/withdraw`, a.auth)).status;

    const assignment = await prisma.assignment.create({
      data: { offeringId: run, title: 'واجب', type: 'HOMEWORK', dueAt: new Date() },
    });
    await prisma.submission.create({ data: { assignmentId: assignment.id, studentId: a.id, textAnswer: 'إجابة' } });
    expect(await withdraw()).toBe(409);

    await prisma.submission.deleteMany({ where: { assignmentId: assignment.id } });
    await prisma.grade.create({ data: { offeringId: run, studentId: a.id, kind: 'MIDTERM', score: 80 } });
    expect(await withdraw()).toBe(409);
    expect(await seats(run)).toBe(1);
  });

  it('ends the approval when staff remove the seat, even if they add the learner back', async () => {
    const a = w.learners[0]!;
    const run = await newRun();
    const id = (await apply(a, run)).body.data.id;
    await send('POST', `/applications/${id}/approve`, w.admin);
    const seat = await prisma.enrollment.findFirstOrThrow({ where: { offeringId: run, studentId: a.id } });
    expect((await send('DELETE', `/enrollments/${seat.id}`, w.admin)).status).toBe(200);
    expect((await send('POST', '/enrollments', w.admin, { studentId: a.id, offeringId: run })).status).toBe(201);
    expect((await prisma.runApplication.findUniqueOrThrow({ where: { id } })).status).toBe('CANCELLED');
    expect(await seats(run)).toBe(1);
  });

  it('moves a seat to another run of the course, with the learner\'s approval', async () => {
    const [a, b] = w.learners as [Learner, Learner];
    const [from, to] = [await newRun(), await newRun()];
    const application = (await apply(a, from)).body.data.id;
    await send('POST', `/applications/${application}/approve`, w.admin);
    const seat = await prisma.enrollment.findFirstOrThrow({ where: { offeringId: from, studentId: a.id } });
    const move = (offeringId: string, auth = w.admin) => send('POST', `/enrollments/${seat.id}/transfer`, auth, { offeringId });

    expect((await move(to, a.auth)).status).toBe(403);
    expect((await move(to, w.otherAdmin)).status).toBe(403);
    await prisma.enrollment.create({ data: { offeringId: to, studentId: b.id } });
    expect((await move(to)).status).toBe(409); // full
    expect([await seats(from), await seats(to)]).toEqual([1, 1]);
    await prisma.enrollment.deleteMany({ where: { offeringId: to } });

    const other = await prisma.course.create({ data: { code: `T-${terms}`, name: 'آخر', institutionId: w.institutionId } });
    expect((await move(await newRun({ courseId: other.id }))).status).toBe(409);

    await prisma.grade.create({ data: { offeringId: from, studentId: a.id, kind: 'MIDTERM', score: 70 } });
    expect((await move(to)).status).toBe(409);
    await prisma.grade.deleteMany({ where: { offeringId: from } });

    expect((await move(to)).status).toBe(200);
    expect([await seats(from), await seats(to)]).toEqual([0, 1]);
    const mine = (await send('GET', '/applications/me', a.auth)).body.data as { offeringId: string; id: string; status: string }[];
    expect(mine.find((r) => r.offeringId === from)!.status).toBe('CANCELLED');
    const moved = mine.find((r) => r.offeringId === to)!;
    expect(moved.status).toBe('APPROVED');
    expect((await send('POST', `/applications/${moved.id}/withdraw`, a.auth)).status).toBe(200);
    expect(await prisma.auditLog.count({ where: { action: 'ENROLLMENT_TRANSFERRED', resourceId: seat.id } })).toBe(1);
  });

  it('counts a submitted paper as work, and keeps a scoped admin to their own students', async () => {
    const a = w.learners[0]!;
    const faculty = await prisma.faculty.create({ data: { name: `كلية ${++terms}`, city: 'طرابلس', institutionId: w.institutionId } });
    const department = await prisma.department.create({ data: { name: 'قسم', facultyId: faculty.id } });
    const course = await prisma.course.create({
      data: { code: `S-${terms}`, name: 'مقرر الكلية', departmentId: department.id, institutionId: w.institutionId },
    });
    const [from, to] = [await newRun({ courseId: course.id }), await newRun({ courseId: course.id })];
    const seat = await prisma.enrollment.create({ data: { offeringId: from, studentId: a.id } });
    const user = await helpers.seedUser({ role: Role.ADMIN });
    await helpers.seedMembership(user.id, w.institutionId, Role.ADMIN);
    await prisma.user.update({ where: { id: user.id }, data: { scopeFacultyId: faculty.id } });
    const scoped = helpers.bearer(user.id, Role.ADMIN, w.institutionId);
    const move = async (auth: Actor) => (await send('POST', `/enrollments/${seat.id}/transfer`, auth, { offeringId: to })).status;

    // The learner is not in the scoped admin's faculty: they may not drop the seat, nor move it.
    expect((await send('DELETE', `/enrollments/${seat.id}`, scoped)).status).toBe(403);
    expect(await move(scoped)).toBe(403);

    await prisma.researchPaper.create({
      data: { studentId: a.id, offeringId: from, institutionId: w.institutionId, title: 'بحث' },
    });
    expect(await move(w.admin)).toBe(409);
    expect(await seats(from)).toBe(1);
  });

  it("tells the faculty's own admins about a withdrawal, and no other faculty's", async () => {
    const a = w.learners[0]!;
    const faculty = async () => prisma.faculty.create({ data: { name: `كلية ${++terms}`, city: 'طرابلس', institutionId: w.institutionId } });
    const [own, other] = [await faculty(), await faculty()];
    const department = await prisma.department.create({ data: { name: 'قسم', facultyId: own.id } });
    const course = await prisma.course.create({
      data: { code: `S-${terms}`, name: 'مقرر الانسحاب', departmentId: department.id, institutionId: w.institutionId },
    });
    const admin = async (scopeFacultyId: string) => {
      const user = await helpers.seedUser({ role: Role.ADMIN });
      await helpers.seedMembership(user.id, w.institutionId, Role.ADMIN);
      await prisma.user.update({ where: { id: user.id }, data: { scopeFacultyId } });
      return user.id;
    };
    const [inside, outside] = [await admin(own.id), await admin(other.id)];
    const run = await newRun({ courseId: course.id, startsAt: new Date(Date.now() + 86_400_000) });
    const id = (await apply(a, run)).body.data.id;
    await send('POST', `/applications/${id}/approve`, w.admin);
    expect((await send('POST', `/applications/${id}/withdraw`, a.auth)).status).toBe(200);

    const told = (userId: string) => prisma.notification.count({ where: { userId, body: { contains: 'مقرر الانسحاب' } } });
    expect([await told(inside), await told(outside)]).toEqual([1, 0]);
  });
});
