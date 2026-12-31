/** A provider admin adds trainers and trainees; neither needs a faculty. Real DB and routes. */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { AddressInfo } from 'node:net';
import { Role } from '@prisma/client';

type Helpers = typeof import('./helpers.js');
let helpers: Helpers;
let prisma: typeof import('../../src/db.js')['prisma'];
let baseUrl: string;
let server: ReturnType<ReturnType<typeof import('../../src/app.js')['createApp']>['listen']>;
type Actor = Record<string, string>;
const w = {} as { admin: Actor; university: Actor; uniRun: string; run: string; courseId: string; institutionId: string };

const send = async (method: string, path: string, auth: Actor, body?: unknown) => {
  const res = await fetch(`${baseUrl}/api/v1${path}`, {
    method,
    headers: { ...auth, 'content-type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
  });
  return { status: res.status, body: (await res.json()) as { data: any } };
};
const who = (email: string) => ({ email, firstName: 'سالم', lastName: 'الطاهر' });

beforeAll(async () => {
  helpers = await import('./helpers.js');
  const { createApp } = await import('../../src/app.js');
  prisma = (await import('../../src/db.js')).prisma;
  server = createApp().listen(0);
  baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  await helpers.truncateAll(prisma);

  const place = async (code: string) => {
    const kind = await prisma.institutionType.upsert({
      where: { code },
      update: {},
      create: { code, nameAr: code, sector: 'TECHNICAL_VOCATIONAL_PROFESSIONAL' },
    });
    const institution = await helpers.seedInstitution();
    await prisma.institution.update({ where: { id: institution.id }, data: { kindId: kind.id, sector: kind.sector } });
    const user = await helpers.seedUser({ role: Role.ADMIN });
    await helpers.seedMembership(user.id, institution.id, Role.ADMIN);
    const teacher = await helpers.seedUser({ role: Role.TEACHER });
    await helpers.seedMembership(teacher.id, institution.id, Role.TEACHER);
    const course = await prisma.course.create({ data: { code: 'S-1', name: 'دورة', institutionId: institution.id } });
    const run = await prisma.courseOffering.create({ data: { courseId: course.id, teacherId: teacher.id, term: 'A', capacity: 2 } });
    return { id: institution.id, auth: helpers.bearer(user.id, Role.ADMIN, institution.id), run: run.id, courseId: course.id };
  };
  const provider = await place('VOCATIONAL_TRAINING_CENTER');
  const university = await place('UNIVERSITY');
  Object.assign(w, { admin: provider.auth, run: provider.run, courseId: provider.courseId, institutionId: provider.id, university: university.auth, uniRun: university.run });
});
afterAll(async () => {
  await new Promise<void>((resolve, reject) => server.close((err) => (err ? reject(err) : resolve())));
});

describe('provider people', () => {
  it('adds a trainee into a seat, who can then use the student app', async () => {
    const path = `/offerings/${w.run}/trainees`;
    const added = await send('POST', path, w.admin, who('New@Example.ly'));
    expect(added.status).toBe(201);
    expect(added.body.data.created).toBe(true);
    const id = added.body.data.userId as string;
    expect((await send('POST', path, w.admin, who('new@example.ly'))).status).toBe(409);

    const student = helpers.bearer(id, Role.STUDENT, w.institutionId);
    for (const own of ['/auth/me', '/enrollments/me', `/offerings/${w.run}/attendance`]) {
      expect([own, (await send('GET', own, student)).status]).toEqual([own, 200]);
    }
    // The admin can hand over the first password.
    expect((await send('POST', `/users/${id}/reset-link`, w.admin)).status).toBe(201);
  });

  it('never pulls in an account from elsewhere, and holds capacity', async () => {
    const path = `/offerings/${w.run}/trainees`;
    const outsider = await helpers.seedUser({ role: Role.STUDENT });
    expect((await send('POST', path, w.admin, who(outsider.email))).status).toBe(409);
    expect(await prisma.membership.count({ where: { userId: outsider.id } })).toBe(0);

    expect((await send('POST', path, w.admin, who('two@example.ly'))).status).toBe(201);
    expect((await send('POST', path, w.admin, who('three@example.ly'))).status).toBe(409);
    // A refused seat leaves no orphan account behind.
    expect(await prisma.user.count({ where: { email: 'three@example.ly' } })).toBe(0);
  });

  it('tells an existing trainee they were added to another run, and says nothing for a new account', async () => {
    const told = () => prisma.notification.findMany({ where: { title: 'أُضفت إلى دورة' }, select: { userId: true, link: true } });
    expect(await told()).toEqual([]);
    const first = await prisma.courseOffering.findUniqueOrThrow({ where: { id: w.run } });
    const next = await prisma.courseOffering.create({ data: { courseId: first.courseId, teacherId: first.teacherId, term: 'C', capacity: 2 } });
    const added = await send('POST', `/offerings/${next.id}/trainees`, w.admin, who('new@example.ly'));
    expect(added.body.data).toEqual({ userId: added.body.data.userId, created: false });
    expect(await told()).toEqual([{ userId: added.body.data.userId, link: `/student/courses/${next.id}` }]);
  });

  it('adds a trainer who can be given a run', async () => {
    const added = await send('POST', '/offerings/trainers', w.admin, { ...who('coach@example.ly'), specialty: 'السلامة' });
    expect(added.status).toBe(201);
    const run = await send('POST', '/offerings', w.admin, { courseId: w.courseId, teacherId: added.body.data.userId, term: 'B', capacity: 5 });
    expect(run.status).toBe(201);
    const trainer = helpers.bearer(added.body.data.userId, Role.TEACHER, w.institutionId);
    expect((await send('GET', '/me/teacher-profile', trainer)).status).toBe(200);
    expect((await send('GET', '/teacher/me/offerings', trainer)).status).toBe(200);
    expect((await send('POST', `/users/${added.body.data.userId}/reset-link`, w.admin)).status).toBe(201);
    // A trainer's own email is not turned into a trainee seat.
    expect((await send('POST', `/offerings/${run.body.data.id}/trainees`, w.admin, who('coach@example.ly'))).status).toBe(409);
  });

  it('is not open to universities or to another institution', async () => {
    expect((await send('POST', `/offerings/${w.uniRun}/trainees`, w.university, who('u@example.ly'))).status).toBe(403);
    expect((await send('POST', '/offerings/trainers', w.university, { ...who('t@example.ly'), specialty: 'رياضيات' })).status).toBe(403);
    expect((await send('POST', `/offerings/${w.run}/trainees`, w.university, who('x@example.ly'))).status).toBe(403);
  });
});
