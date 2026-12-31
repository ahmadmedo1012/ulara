/** In-app role changes keep the membership role in step. Real DB and routes. */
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

const send = (method: string, path: string, auth: Record<string, string>, body?: unknown) =>
  fetch(`${baseUrl}/api/v1${path}`, {
    method,
    headers: { ...auth, 'content-type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
  });

async function world() {
  const a = await helpers.seedInstitution();
  const b = await helpers.seedInstitution();
  const owner = await helpers.seedUser({ role: Role.OWNER });
  const admin = await helpers.seedUser({ role: Role.ADMIN });
  await helpers.seedMembership(admin.id, a.id, Role.ADMIN);
  const member = await helpers.seedUser({ role: Role.STUDENT });
  await helpers.seedMembership(member.id, a.id, Role.STUDENT);
  return {
    a, b, member,
    owner: helpers.bearer(owner.id, Role.OWNER, null),
    admin: helpers.bearer(admin.id, Role.ADMIN, a.id),
  };
}
const roles = async (userId: string) =>
  Object.fromEntries((await prisma.membership.findMany({ where: { userId } })).map((m) => [m.institutionId, m.role]));
const canReadLearners = async (userId: string, role: Role, institutionId: string) =>
  (await send('GET', '/academic/learners', helpers.bearer(userId, role, institutionId))).status;

describe('role changes and membership roles', () => {
  it('owner promotion and demotion move the single membership with the account', async () => {
    const w = await world();
    expect((await send('POST', `/owner/users/${w.member.id}/role`, w.owner, { role: 'QUALITY' })).status).toBe(200);
    expect(await roles(w.member.id)).toEqual({ [w.a.id]: 'QUALITY' });
    expect(await canReadLearners(w.member.id, Role.QUALITY, w.a.id)).toBe(200);
    expect((await send('POST', `/owner/users/${w.member.id}/role`, w.owner, { role: 'STUDENT' })).status).toBe(200);
    expect(await roles(w.member.id)).toEqual({ [w.a.id]: 'STUDENT' });
    expect(await canReadLearners(w.member.id, Role.STUDENT, w.a.id)).toBe(403);
  });

  it('owner path refuses to guess where ADMIN or QUALITY applies, and changes nothing', async () => {
    const w = await world();
    await helpers.seedMembership(w.member.id, w.b.id, Role.STUDENT);
    expect((await send('POST', `/owner/users/${w.member.id}/role`, w.owner, { role: 'ADMIN' })).status).toBe(400);
    expect((await prisma.user.findUniqueOrThrow({ where: { id: w.member.id } })).role).toBe('STUDENT');
    expect(await roles(w.member.id)).toEqual({ [w.a.id]: 'STUDENT', [w.b.id]: 'STUDENT' });
  });

  it('owner raises a multi-institution account only after assigning the institution', async () => {
    const w = await world();
    await helpers.seedMembership(w.member.id, w.b.id, Role.STUDENT);
    const assign = `/owner/institutions/${w.a.id}/administrators`;
    expect((await send('POST', assign, w.owner, { mode: 'existing', email: w.member.email })).status).toBe(201);
    expect((await send('POST', `/owner/users/${w.member.id}/role`, w.owner, { role: 'ADMIN' })).status).toBe(200);
    expect((await prisma.user.findUniqueOrThrow({ where: { id: w.member.id } })).role).toBe('ADMIN');
    expect(await roles(w.member.id)).toEqual({ [w.a.id]: 'ADMIN', [w.b.id]: 'STUDENT' });
    expect(await canReadLearners(w.member.id, Role.ADMIN, w.b.id)).toBe(403);
  });

  it('demotion lowers every oversight membership, revoked ones too', async () => {
    const w = await world();
    const user = await helpers.seedUser({ role: Role.ADMIN });
    await helpers.seedMembership(user.id, w.a.id, Role.ADMIN);
    await helpers.seedMembership(user.id, w.b.id, Role.QUALITY);
    await prisma.membership.updateMany({ where: { userId: user.id, institutionId: w.b.id }, data: { isActive: false } });
    expect((await send('POST', `/owner/users/${user.id}/role`, w.owner, { role: 'STUDENT' })).status).toBe(200);
    expect(await roles(user.id)).toEqual({ [w.a.id]: 'STUDENT', [w.b.id]: 'STUDENT' });
  });

  it('an institution admin cannot change the role of an account shared with another institution', async () => {
    const w = await world();
    await helpers.seedMembership(w.member.id, w.b.id, Role.STUDENT);
    expect((await send('POST', `/admin/users/${w.member.id}/role`, w.admin, { role: 'QUALITY' })).status).toBe(403);
    expect((await prisma.user.findUniqueOrThrow({ where: { id: w.member.id } })).role).toBe('STUDENT');
    expect(await roles(w.member.id)).toEqual({ [w.a.id]: 'STUDENT', [w.b.id]: 'STUDENT' });
  });

  it('owner can restore a QUALITY membership per institution; ADMIN stays the default', async () => {
    const w = await world();
    const user = await helpers.seedUser({ role: Role.QUALITY });
    await helpers.seedMembership(user.id, w.a.id, Role.STUDENT);
    expect(await canReadLearners(user.id, Role.QUALITY, w.a.id)).toBe(403);
    const path = `/owner/institutions/${w.a.id}/administrators`;
    expect((await send('POST', path, w.owner, { mode: 'existing', email: user.email, role: 'QUALITY' })).status).toBe(201);
    expect(await roles(user.id)).toEqual({ [w.a.id]: 'QUALITY' });
    expect(await canReadLearners(user.id, Role.QUALITY, w.a.id)).toBe(200);
    expect((await send('POST', path, w.owner, { mode: 'existing', email: w.member.email })).status).toBe(201);
    expect(await roles(w.member.id)).toEqual({ [w.a.id]: 'ADMIN' });
    expect((await send('POST', path, w.owner, { mode: 'existing', email: user.email, role: 'OWNER' })).status).toBe(400);
  });
});
