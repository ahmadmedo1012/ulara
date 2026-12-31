/** Migration 0012: dated sessions, trainer and venue overlaps. Real DB and routes. */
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
  admin: Actor; foreign: Actor; student: Actor; runA: string; runB: string; trainerB: string;
  studentId: string; roomId: string; foreignRoomId: string; substitute: Actor; substituteId: string; trainerA: Actor;
};

const send = async (method: string, path: string, auth: Actor, body?: unknown) => {
  const res = await fetch(`${baseUrl}/api/v1${path}`, {
    method,
    headers: { ...auth, 'content-type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
  });
  return { status: res.status, body: (await res.json()) as { data: Record<string, unknown> } };
};
const at = (from: string, to: string) => ({ startsAt: `2027-03-02T${from}:00Z`, endsAt: `2027-03-02T${to}:00Z` });

beforeAll(async () => {
  helpers = await import('./helpers.js');
  const { createApp } = await import('../../src/app.js');
  prisma = (await import('../../src/db.js')).prisma;
  server = createApp().listen(0);
  baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  await helpers.truncateAll(prisma);

  const here = await helpers.seedInstitution();
  const there = await helpers.seedInstitution();
  const member = async (institutionId: string, role: Role) => {
    const user = await helpers.seedUser({ role });
    await helpers.seedMembership(user.id, institutionId, role);
    return { id: user.id, auth: helpers.bearer(user.id, role, institutionId) };
  };
  const trainerA = await member(here.id, Role.TEACHER);
  const trainerB = await member(here.id, Role.TEACHER);
  const student = await member(here.id, Role.STUDENT);
  const substitute = await member(here.id, Role.TEACHER);
  const course = await prisma.course.create({ data: { code: 'CS-1', name: 'دورة', institutionId: here.id } });
  const run = async (teacherId: string, term: string) =>
    (await prisma.courseOffering.create({ data: { courseId: course.id, teacherId, term } })).id;
  const room = async (institutionId: string) =>
    (await prisma.facility.create({ data: { institutionId, nameAr: 'قاعة', type: 'CLASSROOM' } })).id;
  Object.assign(w, {
    admin: (await member(here.id, Role.ADMIN)).auth,
    foreign: (await member(there.id, Role.ADMIN)).auth,
    student: student.auth,
    substitute: substitute.auth,
    substituteId: substitute.id,
    trainerA: trainerA.auth,
    studentId: student.id,
    runA: await run(trainerA.id, 'A'),
    runB: await run(trainerB.id, 'B'),
    trainerB: trainerB.id,
    roomId: await room(here.id),
    foreignRoomId: await room(there.id),
  });
});
afterAll(async () => {
  await new Promise<void>((resolve, reject) => server.close((err) => (err ? reject(err) : resolve())));
});

describe('course sessions', () => {
  const path = (run: string) => `/offerings/${run}/sessions`;

  it('refuses a double-booked trainer or venue, and frees both on cancel', async () => {
    const first = await send('POST', path(w.runA), w.admin, { ...at('09:00', '11:00'), facilityId: w.roomId });
    expect(first.status).toBe(201);
    // Back to back is fine; two sessions on one day are two records.
    expect((await send('POST', path(w.runA), w.admin, at('11:00', '12:00'))).status).toBe(201);
    expect((await send('POST', path(w.runA), w.admin, at('10:00', '10:30'))).status).toBe(409);
    expect((await send('POST', path(w.runB), w.admin, { ...at('10:00', '11:00'), facilityId: w.roomId })).status).toBe(409);
    expect((await send('POST', path(w.runB), w.admin, at('10:00', '11:00'))).status).toBe(201);
    const cancel = `${path(w.runA)}/${first.body.data.id as string}/cancel`;
    expect((await send('POST', cancel, w.admin)).status).toBe(200);
    expect((await send('POST', cancel, w.admin)).status).toBe(404);
    expect((await send('POST', path(w.runA), w.admin, { ...at('09:00', '09:30'), facilityId: w.roomId })).status).toBe(201);
  });

  it('keeps tenants and roles out', async () => {
    const slot = at('13:00', '14:00');
    expect((await send('POST', path(w.runA), w.foreign, slot)).status).toBe(403);
    expect((await send('POST', path(w.runA), w.student, slot)).status).toBe(403);
    expect((await send('POST', path(w.runA), w.admin, { ...slot, facilityId: w.foreignRoomId })).status).toBe(404);
    expect((await send('POST', path(w.runA), w.admin, { ...slot, trainerId: w.studentId })).status).toBe(400);
    expect((await send('POST', path(w.runA), w.admin, at('14:00', '14:00'))).status).toBe(400);
    expect((await send('POST', path(w.runA), w.admin, { ...slot, link: 'javascript:alert(1)' })).status).toBe(400);
    expect((await send('GET', path(w.runA), w.student)).status).toBe(403);
    expect((await send('GET', path(w.runA), w.foreign)).status).toBeGreaterThanOrEqual(403);
    await prisma.enrollment.create({ data: { offeringId: w.runA, studentId: w.studentId } });
    expect((await send('GET', path(w.runA), w.student)).status).toBe(200);
  });

  it('a session and a room reservation cannot both hold the venue', async () => {
    const slot = at('15:00', '16:00');
    const institution = await prisma.facility.findUniqueOrThrow({ where: { id: w.roomId } });
    await prisma.facilityReservation.create({
      data: {
        institutionId: institution.institutionId, facilityId: w.roomId, purpose: 'اجتماع', status: 'APPROVED',
        startsAt: new Date(slot.startsAt), endsAt: new Date(slot.endsAt),
      },
    });
    expect((await send('POST', path(w.runA), w.admin, { ...slot, facilityId: w.roomId })).status).toBe(409);
    expect((await send('POST', path(w.runA), w.admin, { ...at('17:00', '18:00'), facilityId: w.roomId })).status).toBe(201);
    const booked = await send('POST', '/operations/reservations', w.admin, {
      facilityId: w.roomId, purpose: 'تدريب', ...at('17:30', '18:30'),
    });
    expect(booked.status).toBe(409);
  });

  it('a reservation still awaiting a decision holds the venue too', async () => {
    const slot = at('19:00', '20:00');
    const booked = await send('POST', '/operations/reservations', w.admin, {
      facilityId: w.roomId, purpose: 'تدريب', ...slot,
    });
    expect(booked.status).toBe(201);
    expect((await send('POST', path(w.runA), w.admin, { ...slot, facilityId: w.roomId })).status).toBe(409);
  });

  it('keeps sessions inside the run, lets a substitute read them, and frees them when the run is cancelled', async () => {
    await prisma.courseOffering.update({
      where: { id: w.runB },
      data: { startsAt: new Date('2027-03-01T00:00:00Z'), endsAt: new Date('2027-03-10T23:59:59Z') },
    });
    const late = { startsAt: '2027-03-11T09:00:00Z', endsAt: '2027-03-11T10:00:00Z' };
    expect((await send('POST', path(w.runB), w.admin, late)).status).toBe(400);
    expect((await send('GET', path(w.runB), w.substitute)).status).toBe(403);
    const made = await send('POST', path(w.runB), w.admin, { ...at('19:00', '20:00'), trainerId: w.substituteId });
    expect(made.status).toBe(201);
    expect((await send('GET', path(w.runB), w.substitute)).status).toBe(200);
    // The run is not theirs, so the booked session is listed on its own.
    const mine = async (auth: typeof w.substitute) =>
      ((await send('GET', '/teacher/me/substitute-sessions', auth)).body.data as unknown as { id: string; offeringId: string }[])
        .map((s) => [s.id, s.offeringId]);
    expect(await mine(w.substitute)).toEqual([[made.body.data.id, w.runB]]);
    expect(await mine(w.trainerA)).toEqual([]);
    expect((await send('GET', '/teacher/me/substitute-sessions', w.student)).status).toBe(403);
    expect((await send('PATCH', `/offerings/${w.runB}`, w.admin, { runStatus: 'CANCELLED' })).status).toBe(200);
    expect(await prisma.courseSession.count({ where: { offeringId: w.runB, cancelledAt: null } })).toBe(0);
    expect((await send('GET', path(w.runB), w.substitute)).status).toBe(403);
    expect(await mine(w.substitute)).toEqual([]);
  });

  it('takes one roll call per dated session, by its trainers or staff', async () => {
    // Started an hour ago, so the roll call is open whenever this runs.
    const now = Date.now();
    const slot = { startsAt: new Date(now - 3_600_000).toISOString(), endsAt: new Date(now - 1_800_000).toISOString() };
    await prisma.enrollment.upsert({
      where: { studentId_offeringId: { studentId: w.studentId, offeringId: w.runA } },
      create: { offeringId: w.runA, studentId: w.studentId },
      update: {},
    });
    const made = await send('POST', path(w.runA), w.admin, slot);
    expect(made.status).toBe(201);
    const roll = `${path(w.runA)}/${made.body.data.id as string}/attendance`;
    const present = { records: [{ studentId: w.studentId, status: 'PRESENT' }] };

    expect((await send('POST', roll, w.student, present)).status).toBe(403);
    expect((await send('POST', roll, w.foreign, present)).status).toBe(403);
    expect((await send('POST', roll, w.substitute, present)).status).toBe(403);
    expect((await send('POST', roll, w.trainerA, present)).status).toBe(200);
    expect((await send('POST', roll, w.admin, { records: [{ studentId: w.studentId, status: 'LATE' }] })).status).toBe(200);
    expect(await prisma.attendanceSession.count({ where: { offeringId: w.runA } })).toBe(1);
    const read = await send('GET', roll, w.trainerA);
    expect(read.body.data).toEqual([expect.objectContaining({ studentId: w.studentId, status: 'LATE' })]);

    // Neither the day-keyed roll call nor a cancel may undo or double it.
    const day = await send('POST', `/teacher/offerings/${w.runA}/attendance`, w.trainerA, { date: slot.startsAt, ...present });
    expect(day.status).toBe(409);
    expect((await send('POST', `${path(w.runA)}/${made.body.data.id as string}/cancel`, w.admin)).status).toBe(409);

    // A day with a session and no roll call yet is already closed to the day sheet.
    const ahead = await send('POST', `/teacher/offerings/${w.runA}/attendance`, w.trainerA, { date: '2027-03-02', ...present });
    expect(ahead.status).toBe(409);
    const future = await send('POST', path(w.runA), w.admin, at('21:00', '22:00'));
    const early = `${path(w.runA)}/${future.body.data.id as string}/attendance`;
    expect((await send('POST', early, w.admin, present)).status).toBe(409);
  });

  it('a roll call waits for a change to the run in flight instead of deadlocking', async () => {
    // Inside the 30-minute early window, so a run cancellation would still cancel it.
    const now = Date.now();
    const made = await send('POST', path(w.runA), w.admin, {
      startsAt: new Date(now + 600_000).toISOString(), endsAt: new Date(now + 1_200_000).toISOString(),
    });
    expect(made.status).toBe(201);
    const sessionId = made.body.data.id as string;
    let pending: ReturnType<typeof send> | undefined;
    await prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT 1 FROM "CourseOffering" WHERE id = ${w.runA} FOR UPDATE`;
      pending = send('POST', `${path(w.runA)}/${sessionId}/attendance`, w.admin, {
        records: [{ studentId: w.studentId, status: 'PRESENT' }],
      });
      await new Promise((resolve) => setTimeout(resolve, 500));
      await tx.courseSession.update({ where: { id: sessionId }, data: { cancelledAt: new Date() } });
    });
    expect((await pending!).status).toBe(409);
  });

  it('the day sheet waits for a session being scheduled for that day', async () => {
    let pending: ReturnType<typeof send> | undefined;
    const run = await prisma.courseOffering.findUniqueOrThrow({
      where: { id: w.runA }, select: { teacherId: true, course: { select: { institutionId: true } } },
    });
    await prisma.$transaction(async (tx) => {
      // What the session route holds while it inserts.
      await tx.$queryRaw`SELECT 1 FROM "CourseOffering" WHERE id = ${w.runA} FOR SHARE`;
      await tx.courseSession.create({
        data: {
          institutionId: run.course.institutionId, offeringId: w.runA, trainerId: run.teacherId,
          startsAt: new Date('2027-03-05T09:00:00Z'), endsAt: new Date('2027-03-05T10:00:00Z'),
        },
      });
      pending = send('POST', `/teacher/offerings/${w.runA}/attendance`, w.trainerA, {
        date: '2027-03-05', records: [{ studentId: w.studentId, status: 'PRESENT' }],
      });
      await new Promise((resolve) => setTimeout(resolve, 500));
    });
    expect((await pending!).status).toBe(409);
  });

  it('does not add a session to a run that is being cancelled', async () => {
    let pending: ReturnType<typeof send> | undefined;
    await prisma.$transaction(async (tx) => {
      // The run is locked and about to be cancelled, as PATCH /offerings/:id does.
      await tx.$queryRaw`SELECT 1 FROM "CourseOffering" WHERE id = ${w.runA} FOR UPDATE`;
      pending = send('POST', path(w.runA), w.admin, at('21:00', '22:00'));
      await new Promise((resolve) => setTimeout(resolve, 500));
      await tx.courseOffering.update({ where: { id: w.runA }, data: { runStatus: 'CANCELLED' } });
    });
    expect((await pending!).status).toBe(409);
  });

  it('tells active trainees about a cancelled meeting that is still ahead, once', async () => {
    const first = await prisma.courseOffering.findUniqueOrThrow({ where: { id: w.runA } });
    const run = (await prisma.courseOffering.create({ data: { courseId: first.courseId, teacherId: w.trainerB, term: 'إشعار' } })).id;
    await prisma.enrollment.create({ data: { offeringId: run, studentId: w.studentId, status: 'active' } });
    const make = async (from: string, to: string) =>
      (await send('POST', path(run), w.admin, { startsAt: from, endsAt: to })).body.data.id as string;
    const ahead = await make('2027-05-04T08:00:00Z', '2027-05-04T09:00:00Z');
    const past = await make('2026-01-05T08:00:00Z', '2026-01-05T09:00:00Z');
    await prisma.notification.deleteMany(); // earlier cancellations told their trainers
    const told = () => prisma.notification.findMany({ where: { title: 'أُلغيت جلسة' }, select: { userId: true, body: true, link: true } });

    expect((await send('POST', `${path(run)}/${past}/cancel`, w.admin)).status).toBe(200);
    expect(await told()).toEqual([]);
    expect((await send('POST', `${path(run)}/${ahead}/cancel`, w.admin)).status).toBe(200);
    expect((await send('POST', `${path(run)}/${ahead}/cancel`, w.admin)).status).toBe(404);
    const all = await told();
    expect(all.map(({ userId, link }) => ({ userId, link })).sort((x, y) => String(x.link).localeCompare(String(y.link)))).toEqual([
      { userId: w.studentId, link: `/student/courses/${run}` },
      { userId: w.trainerB, link: '/teacher/attendance' },
    ]);
    const notice = all[0];
    // 08:00 UTC is 10:00 in Tripoli.
    expect(notice!.body).toMatch(/^دورة، .*4 مايو.*10:00/);
  });

  it('refuses run dates that would leave a live session outside them', async () => {
    const first = await prisma.courseOffering.findUniqueOrThrow({ where: { id: w.runA } });
    const run = (await prisma.courseOffering.create({ data: { courseId: first.courseId, teacherId: w.trainerB, term: 'تواريخ' } })).id;
    const made = await send('POST', path(run), w.admin, { startsAt: '2027-06-10T08:00:00Z', endsAt: '2027-06-10T09:00:00Z' });
    const patch = async (body: object) => (await send('PATCH', `/offerings/${run}`, w.admin, body)).status;

    expect(await patch({ startsAt: '2027-06-11T00:00:00Z' })).toBe(409);
    expect(await patch({ endsAt: '2027-06-10T08:30:00Z' })).toBe(409);
    // Dates that still hold the session, and clearing a date, are fine.
    expect(await patch({ startsAt: '2027-06-10T08:00:00Z', endsAt: '2027-06-10T09:00:00Z' })).toBe(200);
    expect(await patch({ startsAt: null, endsAt: null })).toBe(200);
    await send('POST', `${path(run)}/${made.body.data.id as string}/cancel`, w.admin);
    expect(await patch({ startsAt: '2027-06-11T00:00:00Z' })).toBe(200);
  });

  it('tells a substitute trainer when the run holding their session is cancelled', async () => {
    const first = await prisma.courseOffering.findUniqueOrThrow({ where: { id: w.runA } });
    const run = (await prisma.courseOffering.create({ data: { courseId: first.courseId, teacherId: w.trainerB, term: 'بديل' } })).id;
    const booked = await send('POST', path(run), w.admin, { startsAt: '2027-07-04T08:00:00Z', endsAt: '2027-07-04T09:00:00Z', trainerId: w.substituteId });
    expect(booked.status).toBe(201);
    await prisma.notification.deleteMany();

    expect((await send('PATCH', `/offerings/${run}`, w.admin, { runStatus: 'CANCELLED' })).status).toBe(200);
    const told = await prisma.notification.findMany({ select: { userId: true } });
    expect(told.map((n) => n.userId).sort()).toEqual([w.trainerB, w.substituteId].sort());
  });

  it('does not tell whoever cancels that they cancelled', async () => {
    const first = await prisma.courseOffering.findUniqueOrThrow({
      where: { id: w.runA },
      select: { courseId: true, course: { select: { institutionId: true } } },
    });
    const { userId: adminId } = await prisma.membership.findFirstOrThrow({
      where: { institutionId: first.course.institutionId, role: Role.ADMIN },
    });
    // The admin who cancels is also the run's teacher and the session's trainer.
    const run = (await prisma.courseOffering.create({ data: { courseId: first.courseId, teacherId: adminId, term: 'نفسه' } })).id;
    const make = async (day: string) => {
      const made = await send('POST', path(run), w.admin, { startsAt: `${day}T08:00:00Z`, endsAt: `${day}T09:00:00Z`, trainerId: w.substituteId });
      const id = made.body.data.id as string;
      await prisma.courseSession.update({ where: { id }, data: { trainerId: adminId } });
      return id;
    };
    const one = await make('2027-08-02');
    await make('2027-08-03');
    await prisma.notification.deleteMany();

    expect((await send('POST', `${path(run)}/${one}/cancel`, w.admin)).status).toBe(200);
    expect((await send('PATCH', `/offerings/${run}`, w.admin, { runStatus: 'CANCELLED' })).status).toBe(200);
    expect(await prisma.notification.count()).toBe(0);
  });
});
