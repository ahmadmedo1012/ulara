/** A session acts with the role of the selected membership. Real DB, real login. */
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { AddressInfo } from 'node:net';
import { Role } from '@prisma/client';

type Helpers = typeof import('./helpers.js');
let helpers: Helpers;
let prisma: typeof import('../../src/db.js')['prisma'];
let hashPassword: typeof import('../../src/lib/password.js')['hashPassword'];
let baseUrl: string;
let server: ReturnType<ReturnType<typeof import('../../src/app.js')['createApp']>['listen']>;
const PW = 'Vx9!qmTr4#pLz2';

beforeAll(async () => {
  helpers = await import('./helpers.js');
  const { createApp } = await import('../../src/app.js');
  prisma = (await import('../../src/db.js')).prisma;
  hashPassword = (await import('../../src/lib/password.js')).hashPassword;
  server = createApp().listen(0);
  baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});
afterAll(async () => {
  await new Promise<void>((resolve, reject) => server.close((err) => (err ? reject(err) : resolve())));
});
beforeEach(async () => { await helpers.truncateAll(prisma); });

async function call(method: string, path: string, token?: string, body?: unknown) {
  const res = await fetch(`${baseUrl}/api/v1${path}`, {
    method,
    headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const json = (await res.json().catch(() => ({}))) as { data?: any };
  return { status: res.status, data: json.data };
}

describe('effective role follows the selected membership', () => {
  it('an admin of A who is a student in B cannot act as admin in B', async () => {
    const a = await helpers.seedInstitution();
    const b = await helpers.seedInstitution();
    const user = await helpers.seedUser({ role: Role.ADMIN });
    await prisma.user.update({ where: { id: user.id }, data: { passwordHash: await hashPassword(PW) } });
    await helpers.seedMembership(user.id, a.id, Role.ADMIN);
    await helpers.seedMembership(user.id, b.id, Role.STUDENT);
    const login = await call('POST', '/auth/login', undefined, { email: user.email, password: PW });

    const learner = { category: 'TRAINEE', learnerNumber: 'ER-1', fullNameAr: 'متدرب' };
    const inB = await call('POST', '/auth/select-institution', login.data.accessToken, { institutionId: b.id });
    expect(inB.data.user.membershipRole).toBe('STUDENT');
    expect((await call('POST', '/academic/learners', inB.data.accessToken, learner)).status).toBe(403);

    const inA = await call('POST', '/auth/select-institution', login.data.accessToken, { institutionId: a.id });
    expect(inA.data.user.membershipRole).toBe('ADMIN');
    expect((await call('POST', '/academic/learners', inA.data.accessToken, learner)).status).toBe(201);
  });

  it('a membership alone never raises an account (stale ADMIN after a demotion)', async () => {
    const b = await helpers.seedInstitution();
    const user = await helpers.seedUser({ role: Role.STUDENT });
    await prisma.user.update({ where: { id: user.id }, data: { passwordHash: await hashPassword(PW) } });
    await helpers.seedMembership(user.id, b.id, Role.ADMIN);
    const login = await call('POST', '/auth/login', undefined, { email: user.email, password: PW });
    const learner = { category: 'TRAINEE', learnerNumber: 'ER-2', fullNameAr: 'متدرب' };
    expect((await call('POST', '/academic/learners', login.data.accessToken, learner)).status).toBe(403);
    expect((await call('GET', '/academic/learners', login.data.accessToken)).status).toBe(403);

    await prisma.user.update({ where: { id: user.id }, data: { role: Role.ADMIN } });
    const again = await call('POST', '/auth/login', undefined, { email: user.email, password: PW });
    expect((await call('POST', '/academic/learners', again.data.accessToken, learner)).status).toBe(201);
  });

  it('gives the least privilege before a context is chosen when memberships disagree', async () => {
    const a = await helpers.seedInstitution();
    const b = await helpers.seedInstitution();
    const user = await helpers.seedUser({ role: Role.ADMIN });
    await prisma.user.update({ where: { id: user.id }, data: { passwordHash: await hashPassword(PW) } });
    await helpers.seedMembership(user.id, a.id, Role.ADMIN);
    await helpers.seedMembership(user.id, b.id, Role.STUDENT);
    const login = await call('POST', '/auth/login', undefined, { email: user.email, password: PW });
    const claims = JSON.parse(Buffer.from(login.data.accessToken.split('.')[1], 'base64url').toString()) as { role: string; inst: string | null };
    expect(claims).toMatchObject({ role: 'STUDENT', inst: null });
  });
});
