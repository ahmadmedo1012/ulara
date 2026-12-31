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

describe('PATCH /ai/conversations/:id', () => {
  it('renames only the caller\'s own conversation in the current institution', async () => {
    const a = await helpers.seedInstitution();
    const b = await helpers.seedInstitution();
    const [owner, other] = [await helpers.seedUser({ role: Role.STUDENT }), await helpers.seedUser({ role: Role.STUDENT })];
    for (const [user, institution] of [[owner, a], [owner, b], [other, a]] as const) {
      await helpers.seedMembership(user.id, institution.id, Role.STUDENT);
    }
    const conversation = await prisma.aiConversation.create({ data: { userId: owner.id, institutionId: a.id, title: 'قديم' } });
    const rename = (userId: string, institutionId: string, title: string) =>
      fetch(`${base}/ai/conversations/${conversation.id}`, {
        method: 'PATCH',
        headers: { ...helpers.bearer(userId, Role.STUDENT, institutionId), 'content-type': 'application/json' },
        body: JSON.stringify({ title }),
      });
    const title = async () => (await prisma.aiConversation.findUniqueOrThrow({ where: { id: conversation.id } })).title;

    expect((await rename(other.id, a.id, 'دخيل')).status).toBe(404);
    expect((await rename(owner.id, b.id, 'مؤسسة أخرى')).status).toBe(404);
    expect((await rename(owner.id, a.id, '   ')).status).toBe(400);
    expect((await rename(owner.id, a.id, 'x'.repeat(121))).status).toBe(400);
    expect(await title()).toBe('قديم');

    const response = await rename(owner.id, a.id, '  مراجعة الاختبار  ');
    expect(response.status).toBe(200);
    expect(((await response.json()) as { data: { title: string } }).data.title).toBe('مراجعة الاختبار');
    expect(await title()).toBe('مراجعة الاختبار');
  });
});
