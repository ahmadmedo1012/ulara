/** Course material reaches the assistant's index as it is saved, and leaves it when removed. Real DB and routes. */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { AddressInfo } from 'node:net';
import { rm } from 'node:fs/promises';
import { resolve } from 'node:path';
import { Role } from '@prisma/client';

type Helpers = typeof import('./helpers.js');
let helpers: Helpers;
let prisma: typeof import('../../src/db.js')['prisma'];
let search: typeof import('../../src/modules/ai/knowledge.js')['searchKnowledge'];
let baseUrl: string;
let server: ReturnType<ReturnType<typeof import('../../src/app.js')['createApp']>['listen']>;
type Actor = Record<string, string>;
const w = {} as { institutionId: string; admin: Actor; teacher: Actor; studentId: string; outsiderId: string; courseId: string; offeringId: string };

const send = async (method: string, path: string, auth: Actor, body?: unknown) => {
  const res = await fetch(`${baseUrl}/api/v1${path}`, {
    method,
    headers: { ...auth, 'content-type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  expect(res.status, `${method} ${path}`).toBeLessThan(300);
  return ((await res.json()) as { data: Record<string, unknown> }).data;
};
const uploaded: string[] = [];
const chunks = (sourceId: string) =>
  prisma.aiKnowledgeChunk.findMany({ where: { sourceId }, orderBy: { content: 'asc' } });
const vtt = (line: string) => `WEBVTT\n\n00:00:05.000 --> 00:00:09.000\n${line}\n`;
const lecture = async () =>
  (await send('POST', `/offerings/${w.offeringId}/lectures`, w.teacher, {
    title: 'محاضرة القيود', videoUrl: 'https://youtu.be/dQw4w9WgXcQ', durationSec: 600,
  })).id as string;
const checkpoint = async (lectureId: string) =>
  (await send('POST', `/lectures/${lectureId}/checkpoints`, w.teacher, {
    triggerSec: 70, question: 'ما القيد المزدوج؟', options: ['أ', 'ب'], correctIndex: 0, explanation: 'مدين ودائن',
  })).id as string;

beforeAll(async () => {
  helpers = await import('./helpers.js');
  const { createApp } = await import('../../src/app.js');
  prisma = (await import('../../src/db.js')).prisma;
  search = (await import('../../src/modules/ai/knowledge.js')).searchKnowledge;
  server = createApp().listen(0);
  baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  await helpers.truncateAll(prisma);

  const institution = await helpers.seedInstitution();
  const member = async (role: Role) => {
    const user = await helpers.seedUser({ role });
    await helpers.seedMembership(user.id, institution.id, role);
    return { id: user.id, auth: helpers.bearer(user.id, role, institution.id) };
  };
  const admin = await member(Role.ADMIN);
  const teacher = await member(Role.TEACHER);
  const faculty = await prisma.faculty.create({ data: { name: 'كلية', city: 'طرابلس', institutionId: institution.id } });
  const department = await prisma.department.create({ data: { name: 'قسم', facultyId: faculty.id } });
  const made = await send('POST', '/courses', admin.auth, {
    code: 'IX-1', name: 'محاسبة', departmentId: department.id, description: 'مبادئ المحاسبة',
  });
  const offering = await prisma.courseOffering.create({
    data: { courseId: made.id as string, teacherId: teacher.id, term: 'خريف 2026' },
  });
  const studentId = (await member(Role.STUDENT)).id;
  await prisma.enrollment.create({ data: { studentId, offeringId: offering.id, status: 'active' } });
  Object.assign(w, {
    institutionId: institution.id, admin: admin.auth, teacher: teacher.auth, studentId,
    outsiderId: (await member(Role.STUDENT)).id, courseId: made.id, offeringId: offering.id,
  });
});
afterAll(async () => {
  // The local storage driver writes under ./storage.
  const { transcriptKeyFor } = await import('../../src/modules/ai/transcript.js');
  for (const id of uploaded) await rm(resolve('storage', transcriptKeyFor(id)), { force: true });
  await new Promise<void>((resolve, reject) => server.close((err) => (err ? reject(err) : resolve())));
});

describe('automatic knowledge indexing', () => {
  it('follows a course description: created, changed, cleared', async () => {
    expect((await chunks(w.courseId)).map((c) => c.content)).toEqual(['مبادئ المحاسبة']);
    await send('PATCH', `/courses/${w.courseId}`, w.admin, { description: 'الميزانية العمومية' });
    expect((await chunks(w.courseId)).map((c) => c.content)).toEqual(['الميزانية العمومية']);
    await send('PATCH', `/courses/${w.courseId}`, w.admin, { name: 'محاسبة مالية' });
    expect((await chunks(w.courseId)).map((c) => c.title)).toEqual(['محاسبة مالية']);
    await send('PATCH', `/courses/${w.courseId}`, w.admin, { description: '' });
    expect(await chunks(w.courseId)).toEqual([]);

    const spare = (await send('POST', '/courses', w.admin, {
      code: 'IX-2', name: 'مؤقت', description: 'وصف', departmentId: (await prisma.department.findFirstOrThrow()).id,
    })).id as string;
    expect(await chunks(spare)).toHaveLength(1);
    await send('DELETE', `/courses/${spare}`, w.admin);
    expect(await chunks(spare)).toEqual([]);
  });

  it('indexes an uploaded transcript, replaces it, renames it and removes it with the lecture', async () => {
    const id = await lecture();
    uploaded.push(id);
    await send('PUT', `/lectures/${id}/transcript`, w.teacher, { content: vtt('دفتر اليومية') });
    expect(await chunks(id)).toMatchObject([{ content: 'دفتر اليومية', url: `/student/lectures/${id}?t=5`, institutionId: w.institutionId }]);
    // Indexing early gives nobody new access.
    const ask = async (userId: string) =>
      (await search(prisma, w.institutionId, 'دفتر اليومية', { userId, role: Role.STUDENT })).map((hit) => hit.sourceId);
    expect(await ask(w.studentId)).toContain(id);
    expect(await ask(w.outsiderId)).not.toContain(id);

    await send('PUT', `/lectures/${id}/transcript`, w.teacher, { content: vtt('دفتر الأستاذ') });
    expect((await chunks(id)).map((c) => c.content)).toEqual(['دفتر الأستاذ']);
    await send('PATCH', `/lectures/${id}`, w.teacher, { title: 'عنوان جديد' });
    expect((await chunks(id)).map((c) => c.title)).toEqual(['عنوان جديد']);

    const question = await checkpoint(id);
    await send('DELETE', `/lectures/${id}`, w.teacher);
    expect(await chunks(id)).toEqual([]);
    expect(await chunks(question)).toEqual([]);
  });

  it('follows a checkpoint: created, edited, deleted', async () => {
    const id = await lecture();
    const question = await checkpoint(id);
    expect(await chunks(question)).toMatchObject([{ content: 'ما القيد المزدوج؟\nمدين ودائن', locator: expect.any(String) }]);
    await send('PATCH', `/checkpoints/${question}`, w.teacher, { explanation: 'طرفان متساويان' });
    expect((await chunks(question)).map((c) => c.content)).toEqual(['ما القيد المزدوج؟\nطرفان متساويان']);
    await send('DELETE', `/checkpoints/${question}`, w.teacher);
    expect(await chunks(question)).toEqual([]);
  });

  it('reindex fills in older material, drops orphans and keeps what it cannot read', async () => {
    const id = await lecture();
    uploaded.push(id);
    await send('PUT', `/lectures/${id}/transcript`, w.teacher, { content: vtt('ميزان المراجعة') });
    const question = await checkpoint(id);
    await prisma.aiKnowledgeChunk.deleteMany({});
    // Left behind by deletions made before removal was automatic.
    await prisma.aiKnowledgeChunk.createMany({
      data: ['lecture', 'checkpoint', 'course'].map((sourceType) => ({
        institutionId: w.institutionId, sourceType, sourceId: `gone-${sourceType}`, title: 't', content: 'c',
      })),
    });
    // Another institution's rows are not this admin's to remove.
    const elsewhere = await helpers.seedInstitution();
    await prisma.aiKnowledgeChunk.create({
      data: { institutionId: elsewhere.id, sourceType: 'course', sourceId: 'elsewhere', title: 't', content: 'c' },
    });
    await send('POST', '/ai/knowledge/reindex', w.admin, {});
    expect(await chunks('elsewhere')).toHaveLength(1);
    expect(await chunks(id)).toHaveLength(1);
    expect(await chunks(question)).toHaveLength(1);
    expect(await prisma.aiKnowledgeChunk.count({ where: { sourceId: { startsWith: 'gone-' } } })).toBe(0);

    await prisma.lecture.update({ where: { id }, data: { transcriptUrl: '/api/v1/files/lectures/missing.vtt' } });
    const result = await send('POST', '/ai/knowledge/reindex', w.admin, {});
    expect(result.skippedTranscripts).toBeGreaterThan(0);
    expect((await chunks(id)).map((c) => c.content)).toEqual(['ميزان المراجعة']);
  });

});
