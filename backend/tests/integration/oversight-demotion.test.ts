/** An institution admin cannot change the role of an admin or quality account. Real DB and routes. */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { AddressInfo } from 'node:net';
import { Role } from '@prisma/client';

type Helpers = typeof import('./helpers.js');
let helpers: Helpers;
let prisma: typeof import('../../src/db.js')['prisma'];
let baseUrl: string;
let server: ReturnType<ReturnType<typeof import('../../src/app.js')['createApp']>['listen']>;
type Actor = Record<string, string>;
const w = {} as { admin: Actor; owner: Actor; ids: Record<string, string> };

beforeAll(async () => {
  helpers = await import('./helpers.js');
  const { createApp } = await import('../../src/app.js');
  prisma = (await import('../../src/db.js')).prisma;
  server = createApp().listen(0);
  baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  await helpers.truncateAll(prisma);

  const here = await helpers.seedInstitution();
  const person = async (role: Role, membership: Role = role) => {
    const user = await helpers.seedUser({ role });
    if (role !== Role.OWNER) await helpers.seedMembership(user.id, here.id, membership);
    return user.id;
  };
  const adminId = await person(Role.ADMIN);
  const ownerId = await person(Role.OWNER);
  w.admin = helpers.bearer(adminId, Role.ADMIN, here.id);
  w.owner = helpers.bearer(ownerId, Role.OWNER);
  w.ids = {
    colleague: await person(Role.ADMIN),
    quality: await person(Role.QUALITY),
    adminByMembership: await person(Role.TEACHER, Role.ADMIN),
    // The account is an admin even though its seat here says otherwise.
    adminSeatedAsStudent: await person(Role.ADMIN, Role.STUDENT),
    student: await person(Role.STUDENT),
  };
});
afterAll(async () => {
  await new Promise<void>((resolve, reject) => server.close((err) => (err ? reject(err) : resolve())));
});

const post = async (actor: Actor, path: string, body?: unknown) =>
  (await fetch(`${baseUrl}/api/v1${path}`, {
    method: 'POST',
    headers: { ...actor, 'content-type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
  })).status;

describe('changing the role of an oversight account', () => {
  it.each(['colleague', 'quality', 'adminByMembership', 'adminSeatedAsStudent'])('is refused to an institution admin for %s', async (who) => {
    const id = w.ids[who]!;
    const before = await prisma.user.findUniqueOrThrow({ where: { id }, select: { role: true, memberships: { select: { role: true } } } });
    expect(await post(w.admin, `/admin/users/${id}/role`, { role: 'STUDENT' })).toBe(403);
    expect(await prisma.user.findUniqueOrThrow({ where: { id }, select: { role: true, memberships: { select: { role: true } } } })).toEqual(before);
    expect(await post(w.admin, `/users/${id}/reset-link`)).toBe(403);
  });

  it('stays open to the owner, and ordinary role changes stay open to the admin', async () => {
    expect(await post(w.admin, `/admin/users/${w.ids.student}/role`, { role: 'QUALITY' })).toBe(200);
    // Once promoted, only the owner can take it back.
    expect(await post(w.admin, `/admin/users/${w.ids.student}/role`, { role: 'STUDENT' })).toBe(403);
    expect(await post(w.owner, `/admin/users/${w.ids.colleague}/role`, { role: 'STUDENT' })).toBe(200);
  });
});
