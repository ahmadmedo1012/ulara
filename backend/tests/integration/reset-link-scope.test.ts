/** Who may mint a password-reset link for whom. A link is the account, so this is takeover-critical. */
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { AddressInfo } from 'node:net';
import { Role } from '@prisma/client';

type Helpers = typeof import('./helpers.js');
let helpers: Helpers;
let prisma: typeof import('../../src/db.js')['prisma'];
let baseUrl: string;
let server: ReturnType<ReturnType<typeof import('../../src/app.js')['createApp']>['listen']>;
type Actor = Record<string, string>;
const w = {} as { admin: Actor; owner: Actor; ids: Record<string, string> };
let newAdmin: () => Promise<void>;

beforeAll(async () => {
  helpers = await import('./helpers.js');
  const { createApp } = await import('../../src/app.js');
  prisma = (await import('../../src/db.js')).prisma;
  server = createApp().listen(0);
  baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  await helpers.truncateAll(prisma);

  const here = await helpers.seedInstitution();
  const there = await helpers.seedInstitution();
  const person = async (role: Role, ...memberships: Array<[string, Role]>) => {
    const user = await helpers.seedUser({ role });
    for (const [institutionId, as] of memberships) await helpers.seedMembership(user.id, institutionId, as);
    return user.id;
  };
  newAdmin = async () => {
    const id = await person(Role.ADMIN, [here.id, Role.ADMIN]);
    w.admin = helpers.bearer(id, Role.ADMIN, here.id);
    w.ids.self = id;
  };
  const ownerId = await person(Role.OWNER);
  w.owner = helpers.bearer(ownerId, Role.OWNER);
  w.ids = {
    student: await person(Role.STUDENT, [here.id, Role.STUDENT]),
    teacher: await person(Role.TEACHER, [here.id, Role.TEACHER]),
    foreignStudent: await person(Role.STUDENT, [there.id, Role.STUDENT]),
    foreignAdmin: await person(Role.ADMIN, [there.id, Role.ADMIN]),
    owner: ownerId,
    ownerWithSeatHere: await person(Role.OWNER, [here.id, Role.STUDENT]),
    colleagueAdmin: await person(Role.ADMIN, [here.id, Role.ADMIN]),
    quality: await person(Role.QUALITY, [here.id, Role.QUALITY]),
    adminByMembership: await person(Role.TEACHER, [here.id, Role.ADMIN]),
    alsoElsewhere: await person(Role.TEACHER, [here.id, Role.TEACHER], [there.id, Role.TEACHER]),
  };
});
afterAll(async () => {
  await new Promise<void>((resolve, reject) => server.close((err) => (err ? reject(err) : resolve())));
});

const mint = async (actor: Actor, target: string) =>
  (await fetch(`${baseUrl}/api/v1/users/${w.ids[target]}/reset-link`, { method: 'POST', headers: actor })).status;
const tokensFor = (target: string) => prisma.passwordResetToken.count({ where: { userId: w.ids[target] } });

describe('POST /users/:id/reset-link', () => {
  // The route allows ten a minute for each actor, so every case signs in its own admin.
  beforeEach(() => newAdmin());

  it('stops one admin after ten requests in a minute', async () => {
    const statuses: number[] = [];
    for (let i = 0; i < 11; i++) statuses.push(await mint(w.admin, 'student'));
    expect(statuses).toEqual([...Array<number>(10).fill(201), 429]);
  });

  it.each([
    ['foreignStudent', 404],
    ['foreignAdmin', 404],
    ['owner', 404],
    ['ownerWithSeatHere', 403],
    ['colleagueAdmin', 403],
    ['quality', 403],
    ['adminByMembership', 403],
    ['alsoElsewhere', 403],
    ['self', 403],
  ])('refuses an institution admin for %s and mints nothing', async (target, status) => {
    expect(await mint(w.admin, target)).toBe(status);
    expect(await tokensFor(target)).toBe(0);
  });

  it('still serves the institution admin for their own students and teachers, and the owner for anyone', async () => {
    expect(await mint(w.admin, 'student')).toBe(201);
    expect(await mint(w.admin, 'teacher')).toBe(201);
    expect(await mint(w.owner, 'foreignAdmin')).toBe(201);
  });

  it('in production, mints nothing when it has no address to put in the link', async () => {
    const { env } = await import('../../src/env.js');
    const before = { NODE_ENV: env.NODE_ENV, APP_ORIGIN: env.APP_ORIGIN };
    const count = await tokensFor('student');
    try {
      Object.assign(env, { NODE_ENV: 'production', APP_ORIGIN: undefined });
      expect(await mint(w.admin, 'student')).toBe(503);
      expect(await tokensFor('student')).toBe(count);
      // A listed browser Origin or the configured address is enough; any other Origin is not.
      expect(await mint({ ...w.admin, origin: 'https://example.test' }, 'student')).toBe(503);
      expect(await mint({ ...w.admin, origin: env.corsOrigins[0]! }, 'student')).toBe(201);
      Object.assign(env, { APP_ORIGIN: 'https://example.test' });
      expect(await mint(w.admin, 'student')).toBe(201);
    } finally {
      Object.assign(env, before);
    }
  });

  it('keeps a faculty-scoped admin inside their faculty', async () => {
    const { institutionId } = await prisma.membership.findFirstOrThrow({ where: { userId: w.ids.self } });
    const faculty = () => prisma.faculty.create({ data: { institutionId, name: `كلية ${Math.random()}`, city: 'طرابلس' } });
    const [mine, other] = [await faculty(), await faculty()];
    const department = await prisma.department.create({ data: { facultyId: mine.id, name: 'قسم' } });
    const seat = await prisma.membership.findFirstOrThrow({ where: { userId: w.ids.student } });
    await prisma.studentProfile.create({
      data: {
        userId: w.ids.student!, membershipId: seat.id, institutionId, universityId: 'S-1',
        facultyId: mine.id, departmentId: department.id, year: 1,
      },
    });
    await prisma.user.update({ where: { id: w.ids.self }, data: { scopeFacultyId: other.id } });
    expect(await mint(w.admin, 'student')).toBe(403);
    await prisma.user.update({ where: { id: w.ids.self }, data: { scopeFacultyId: mine.id } });
    expect(await mint(w.admin, 'student')).toBe(201);
    await prisma.user.update({ where: { id: w.ids.self }, data: { scopeFacultyId: null } });
  });

  it('does not let an institution admin demote or deactivate a platform owner who has a seat there', async () => {
    await helpers.seedUser({ role: Role.OWNER }); // so the last-owner guard is not what refuses
    const send = async (method: string, path: string, body: object) =>
      (await fetch(`${baseUrl}/api/v1${path}`, {
        method, headers: { ...w.admin, 'content-type': 'application/json' }, body: JSON.stringify(body),
      })).status;
    const id = w.ids.ownerWithSeatHere;
    expect(await send('POST', `/admin/users/${id}/role`, { role: 'STUDENT' })).toBe(403);
    expect(await send('PATCH', `/users/${id}`, { isActive: false })).toBe(403);
    expect(await prisma.user.findUniqueOrThrow({ where: { id } })).toMatchObject({ role: 'OWNER', isActive: true });
  });
});
