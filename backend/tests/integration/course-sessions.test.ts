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
  studentId: string; roomId: string; foreignRoomId: string; substitute: Actor; substituteId: string;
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
    expect((await send('PATCH', `/offerings/${w.runB}`, w.admin, { runStatus: 'CANCELLED' })).status).toBe(200);
    expect(await prisma.courseSession.count({ where: { offeringId: w.runB, cancelledAt: null } })).toBe(0);
    expect((await send('GET', path(w.runB), w.substitute)).status).toBe(403);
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
});
