import { Role } from '@prisma/client';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { AddressInfo } from 'node:net';
import type { Server } from 'node:http';

let helpers: typeof import('./helpers.js');
let prisma: (typeof import('../../src/db.js'))['prisma'];
let server: Server;
let base: string;

beforeAll(async () => {
  helpers = await import('./helpers.js');
  const { createApp } = await import('../../src/app.js');
  ({ prisma } = await import('../../src/db.js'));
  server = createApp().listen(0);
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api/v1`;
});
afterAll(async () => { server.close(); await prisma.$disconnect(); });
beforeEach(async () => { await helpers.truncateAll(prisma); });

type Headers = Record<string, string>;
const call = (headers: Headers, method: string, path: string, body?: unknown) =>
  fetch(base + path, {
    method,
    headers: { ...headers, ...(body ? { 'content-type': 'application/json' } : {}) },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });

async function person(role: Role, institutionId: string) {
  const user = await helpers.seedUser({ role });
  await helpers.seedMembership(user.id, institutionId, role);
  return { id: user.id, auth: helpers.bearer(user.id, role, institutionId) };
}

async function world() {
  const a = await helpers.seedInstitution();
  const b = await helpers.seedInstitution();
  return {
    a, b,
    adminA: await person(Role.ADMIN, a.id),
    studentA: await person(Role.STUDENT, a.id),
    adminB: await person(Role.ADMIN, b.id),
    studentB: await person(Role.STUDENT, b.id),
  };
}

const feed = async (auth: Headers) =>
  ((await (await call(auth, 'GET', '/announcements/feed')).json()) as { data: { title: string }[] }).data.map((row) => row.title);

const announce = (auth: Headers, title: string) =>
  call(auth, 'POST', '/announcements', { title, body: 'نص الإعلان', scope: 'PLATFORM' });

describe('institution-wide announcements stay in the institution', () => {
  it('reaches the author\'s institution and nobody else', async () => {
    const w = await world();
    expect((await announce(w.adminA.auth, 'إعلان ألفا')).status).toBe(201);
    expect(await feed(w.studentA.auth)).toContain('إعلان ألفا');
    expect(await feed(w.adminA.auth)).toContain('إعلان ألفا');
    expect(await feed(w.studentB.auth)).not.toContain('إعلان ألفا');
    expect(await feed(w.adminB.auth)).not.toContain('إعلان ألفا');
    const bells = await prisma.notification.findMany({ select: { userId: true } });
    expect(bells.map((n) => n.userId)).toEqual([w.studentA.id]);
  });

  it('still lets the platform owner reach everyone', async () => {
    const w = await world();
    const owner = await helpers.seedUser({ role: Role.OWNER });
    expect((await announce(helpers.bearer(owner.id, Role.OWNER), 'إعلان المنصة')).status).toBe(201);
    expect(await feed(w.studentA.auth)).toContain('إعلان المنصة');
    expect(await feed(w.studentB.auth)).toContain('إعلان المنصة');
  });
});

describe('account-wide changes to a person who also belongs elsewhere', () => {
  it('refuses another institution\'s admin, and keeps working for its own people', async () => {
    const w = await world();
    await helpers.seedMembership(w.studentB.id, w.a.id, Role.STUDENT);
    const untouched = () => prisma.user.findUniqueOrThrow({ where: { id: w.studentB.id }, select: { isActive: true, role: true, tokenVersion: true } });
    const before = await untouched();
    expect((await call(w.adminA.auth, 'PATCH', `/users/${w.studentB.id}`, { isActive: false })).status).toBe(403);
    expect((await call(w.adminA.auth, 'POST', `/admin/users/${w.studentB.id}/role`, { role: 'TEACHER' })).status).toBe(403);
    expect(await untouched()).toEqual(before);
    const name = async () => (await prisma.user.findUniqueOrThrow({ where: { id: w.studentB.id }, select: { firstName: true } })).firstName;
    const stored = await name();
    expect((await call(w.adminA.auth, 'PATCH', `/users/${w.studentB.id}`, { firstName: 'اسم آخر' })).status).toBe(403);
    expect(await name()).toBe(stored);
    expect((await call(w.studentB.auth, 'PATCH', `/users/${w.studentB.id}`, { firstName: 'اسمي' })).status).toBe(200);
    expect((await call(w.adminA.auth, 'PATCH', `/users/${w.studentA.id}`, { firstName: 'اسم' })).status).toBe(200);
    expect((await call(w.adminA.auth, 'PATCH', `/users/${w.studentA.id}`, { isActive: false })).status).toBe(200);
  });

  it('keeps the cross-platform demo cleanup for the platform owner', async () => {
    const w = await world();
    expect((await call(w.adminA.auth, 'DELETE', '/users/demo-cohort')).status).toBe(403);
    expect((await call(w.adminA.auth, 'GET', '/users/demo-cohort')).status).toBe(403);
  });
});

describe('an oversight account\'s faculty scope', () => {
  async function faculty(institutionId: string) {
    return prisma.faculty.create({ data: { name: 'كلية', city: 'طرابلس', institutionId } });
  }
  const scope = (auth: Headers, userId: string, scopeFacultyId: string | null) =>
    call(auth, 'POST', `/admin/users/${userId}/scope`, { scopeFacultyId });
  const stored = async (id: string) =>
    (await prisma.user.findUniqueOrThrow({ where: { id }, select: { scopeFacultyId: true } })).scopeFacultyId;

  it('is set only by the institution the account belongs to, to its own faculty', async () => {
    const w = await world();
    const peerA = await person(Role.ADMIN, w.a.id);
    const own = await faculty(w.a.id);
    const foreign = await faculty(w.b.id);
    expect((await scope(w.adminB.auth, peerA.id, foreign.id)).status).toBe(404);
    expect((await scope(w.adminA.auth, peerA.id, foreign.id)).status).toBe(404);
    expect(await stored(peerA.id)).toBeNull();
    expect((await scope(w.adminA.auth, peerA.id, own.id)).status).toBe(200);
    expect((await scope(w.adminB.auth, peerA.id, null)).status).toBe(404);
    expect(await stored(peerA.id)).toBe(own.id);
    await helpers.seedMembership(peerA.id, w.b.id, Role.ADMIN);
    expect((await scope(w.adminA.auth, peerA.id, null)).status).toBe(403);
    expect(await stored(peerA.id)).toBe(own.id);
  });
});

describe('the training leaderboard', () => {
  it('names only people of the caller\'s institution', async () => {
    const w = await world();
    await prisma.pointsLedger.createMany({
      data: [w.studentA, w.studentB].map((p) => ({ userId: p.id, points: 10, reason: 'lesson' })),
    });
    const ranked = async (auth: Headers) =>
      ((await (await call(auth, 'GET', '/training/leaderboard')).json()) as { data: { userId: string }[] }).data.map((row) => row.userId);
    expect(await ranked(w.studentA.auth)).toEqual([w.studentA.id]);
    expect(await ranked(w.studentB.auth)).toEqual([w.studentB.id]);
    const owner = await helpers.seedUser({ role: Role.OWNER });
    expect((await ranked(helpers.bearer(owner.id, Role.OWNER))).sort()).toEqual([w.studentA.id, w.studentB.id].sort());
  });
});
