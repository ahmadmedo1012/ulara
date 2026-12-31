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

describe('a reopened history', () => {
  it('leads with the last used chat and remembers which replies had no course source', async () => {
    const institution = await helpers.seedInstitution();
    const student = await helpers.seedUser({ role: Role.STUDENT });
    await helpers.seedMembership(student.id, institution.id, Role.STUDENT);
    const at = (day: number) => new Date(Date.UTC(2026, 0, day));
    const chat = (title: string, day: number) =>
      prisma.aiConversation.create({ data: { userId: student.id, institutionId: institution.id, title, createdAt: at(day) } });
    const old = await chat('قديمة', 1);
    // A newer chat of someone else, and one of this student's in another institution.
    const elsewhere = await helpers.seedInstitution();
    const other = await helpers.seedUser({ role: Role.STUDENT });
    await prisma.aiConversation.create({ data: { userId: other.id, institutionId: institution.id, title: 'لغيره', createdAt: at(20) } });
    await prisma.aiConversation.create({ data: { userId: student.id, institutionId: elsewhere.id, title: 'مؤسسة أخرى', createdAt: at(20) } });
    await chat('أحدث', 5);
    const reply = (model: string | null, citations: object[] | null, day: number) =>
      prisma.aiMessage.create({
        data: { conversationId: old.id, role: 'ASSISTANT', content: 'رد', model, ...(citations ? { citations } : {}), createdAt: at(day) },
      });
    const unsourced = await reply('some/model', [], 6);
    await reply('gap-aware-composer', [], 7);
    await reply(null, null, 8);
    const sourced = await reply('some/model', [{ index: 1, title: 'م', locator: null, url: null, snippet: 'م' }], 9);
    const get = async <T>(path: string) =>
      ((await (await fetch(`${base}${path}`, { headers: helpers.bearer(student.id, Role.STUDENT, institution.id) })).json()) as { data: T }).data;

    for (const query of ['', '?cursor=']) {
      const list = await get<{ title: string; lastMessageAt: string }[]>(`/ai/conversations${query}`);
      expect(list.map((c) => c.title)).toEqual(['قديمة', 'أحدث']);
      expect(list.map((c) => c.lastMessageAt)).toEqual([at(9).toISOString(), at(5).toISOString()]);
    }
    const rows = await get<{ id: string; unsourced: boolean }[]>(`/ai/conversations/${old.id}/messages`);
    expect(rows.filter((r) => r.unsourced).map((r) => r.id)).toEqual([unsourced.id]);
    expect(rows.find((r) => r.id === sourced.id)?.unsourced).toBe(false);
  });
});
