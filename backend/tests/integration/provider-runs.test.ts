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
const w = {} as { center: Actor; scoped: Actor; university: Actor; foreign: Actor; trainerId: string };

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
  });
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
    expect((await send('PATCH', path, w.center, { capacity: 1 })).status).toBe(400);
    expect((await send('PATCH', path, w.center, {})).status).toBe(400);
    expect((await send('PATCH', path, w.foreign, { runStatus: 'OPEN' })).status).toBe(403);
    expect((await send('PATCH', path, w.scoped, { runStatus: 'OPEN' })).status).toBe(403);
    const updated = await send('PATCH', path, w.center, { runStatus: 'OPEN', priceMillimes: null });
    expect(updated.status).toBe(200);
    expect(updated.body.data).toMatchObject({ runStatus: 'OPEN', priceMillimes: null, deliveryMode: 'ONLINE' });
    expect(await prisma.auditLog.count({ where: { action: 'OFFERING_UPDATED' } })).toBe(1);
  });
});
