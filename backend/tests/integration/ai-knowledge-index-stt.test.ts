/** The speech-to-text path indexes what it transcribes. The provider is stubbed; nothing leaves the machine. */
import { rm } from 'node:fs/promises';
import { resolve } from 'node:path';
import type { AddressInfo } from 'node:net';
import { afterAll, describe, expect, it, vi } from 'vitest';
import { Role } from '@prisma/client';

const before = { STT_API_URL: process.env.STT_API_URL, STT_API_KEY: process.env.STT_API_KEY };
process.env.STT_API_URL = 'https://stt.invalid/v1';
process.env.STT_API_KEY = 'test-only';

const realFetch = globalThis.fetch;
const provider = vi.fn(async () => new Response(JSON.stringify({ segments: [{ start: 5, end: 9, text: 'دفتر اليومية' }] })));
vi.stubGlobal('fetch', (input: string | URL | Request, init?: RequestInit) =>
  String(input).startsWith('https://stt.invalid/') ? provider() : realFetch(input, init));

const helpers = await import('./helpers.js');
const { prisma } = await import('../../src/db.js');
const { getStorage } = await import('../../src/lib/storage.js');
const { createApp } = await import('../../src/app.js');
const { transcriptKeyFor } = await import('../../src/modules/ai/transcript.js');
const server = createApp().listen(0);
const written: string[] = [];

afterAll(async () => {
  vi.unstubAllGlobals();
  for (const [key, value] of Object.entries(before)) {
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
  // The local storage driver writes under ./storage.
  for (const key of written) await rm(resolve('storage', key), { force: true });
  await new Promise<void>((done, fail) => server.close((err) => (err ? fail(err) : done())));
});

describe('knowledge indexing after speech-to-text', () => {
  it('transcribes an uploaded lecture and indexes the result', async () => {
    await helpers.truncateAll(prisma);
    const institution = await helpers.seedInstitution();
    const teacher = await helpers.seedUser({ role: Role.TEACHER });
    await helpers.seedMembership(teacher.id, institution.id, Role.TEACHER);
    const faculty = await prisma.faculty.create({ data: { name: 'كلية', city: 'طرابلس', institutionId: institution.id } });
    const department = await prisma.department.create({ data: { name: 'قسم', facultyId: faculty.id } });
    const course = await prisma.course.create({
      data: { code: 'IX-S', name: 'محاسبة', departmentId: department.id, institutionId: institution.id },
    });
    const offering = await prisma.courseOffering.create({ data: { courseId: course.id, teacherId: teacher.id, term: 'خريف' } });
    const lecture = await prisma.lecture.create({
      data: { offeringId: offering.id, title: 'محاضرة', videoUrl: '/api/v1/files/lectures/stt-index.mp4' },
    });
    written.push('lectures/stt-index.mp4', transcriptKeyFor(lecture.id));
    await getStorage().put('lectures/stt-index.mp4', Buffer.from('not really a video'));

    const res = await realFetch(
      `http://127.0.0.1:${(server.address() as AddressInfo).port}/api/v1/lectures/${lecture.id}/transcript/generate`,
      { method: 'POST', headers: helpers.bearer(teacher.id, Role.TEACHER, institution.id) },
    );
    expect(res.status).toBe(202);
    // The job runs after the response.
    await vi.waitFor(async () => {
      expect(await prisma.aiKnowledgeChunk.findMany({ where: { sourceId: lecture.id } })).toMatchObject([
        { content: 'دفتر اليومية', url: `/student/lectures/${lecture.id}?t=5` },
      ]);
    });
    expect(provider).toHaveBeenCalledTimes(1);

    // A link elsewhere that merely looks like ours never reads a stored file.
    const linked = await prisma.lecture.create({
      data: { offeringId: offering.id, title: 'رابط', videoUrl: 'https://example.invalid/files/lectures/stt-index.mp4' },
    });
    await realFetch(
      `http://127.0.0.1:${(server.address() as AddressInfo).port}/api/v1/lectures/${linked.id}/transcript/generate`,
      { method: 'POST', headers: helpers.bearer(teacher.id, Role.TEACHER, institution.id) },
    );
    await vi.waitFor(async () => {
      expect(await prisma.lecture.findUnique({ where: { id: linked.id } })).toMatchObject({
        transcriptStatus: 'FAILED', transcriptError: 'تعذّر قراءة ملف المحاضرة من التخزين.',
      });
    });
    expect(provider).toHaveBeenCalledTimes(1);

    // Nor does another institution's lecture that names the same upload.
    const far = await helpers.seedInstitution();
    const stranger = await helpers.seedUser({ role: Role.TEACHER });
    await helpers.seedMembership(stranger.id, far.id, Role.TEACHER);
    const farFaculty = await prisma.faculty.create({ data: { name: 'كلية', city: 'طرابلس', institutionId: far.id } });
    const farDepartment = await prisma.department.create({ data: { name: 'قسم', facultyId: farFaculty.id } });
    const farCourse = await prisma.course.create({
      data: { code: 'IX-F', name: 'آخر', departmentId: farDepartment.id, institutionId: far.id },
    });
    const farRun = await prisma.courseOffering.create({ data: { courseId: farCourse.id, teacherId: stranger.id, term: 'خريف' } });
    const copy = await prisma.lecture.create({
      data: { offeringId: farRun.id, title: 'نسخة', videoUrl: '/api/v1/files/lectures/stt-index.mp4' },
    });
    await realFetch(
      `http://127.0.0.1:${(server.address() as AddressInfo).port}/api/v1/lectures/${copy.id}/transcript/generate`,
      { method: 'POST', headers: helpers.bearer(stranger.id, Role.TEACHER, far.id) },
    );
    await vi.waitFor(async () => {
      expect(await prisma.lecture.findUnique({ where: { id: copy.id } })).toMatchObject({ transcriptStatus: 'FAILED' });
    });
    expect(provider).toHaveBeenCalledTimes(1);

    // The far row does not cost the owner their own transcript.
    const again = await realFetch(
      `http://127.0.0.1:${(server.address() as AddressInfo).port}/api/v1/lectures/${lecture.id}/transcript/generate`,
      { method: 'POST', headers: helpers.bearer(teacher.id, Role.TEACHER, institution.id) },
    );
    expect(again.status).toBe(202);
    await vi.waitFor(() => expect(provider).toHaveBeenCalledTimes(2));
    await prisma.lecture.delete({ where: { id: copy.id } });

    // Same institution, unrelated course and teacher: a row written before the
    // write check existed. Nor does a second spelling of the same object.
    const colleague = await helpers.seedUser({ role: Role.TEACHER });
    await helpers.seedMembership(colleague.id, institution.id, Role.TEACHER);
    const next = await prisma.course.create({
      data: { code: 'IX-N', name: 'مجاور', departmentId: department.id, institutionId: institution.id },
    });
    const nextRun = await prisma.courseOffering.create({ data: { courseId: next.id, teacherId: colleague.id, term: 'خريف' } });
    for (const name of ['stt-index.mp4', './stt-index.mp4']) {
      const other = await prisma.lecture.create({
        data: { offeringId: nextRun.id, title: 'نسخة', videoUrl: `/api/v1/files/lectures/${name}` },
      });
      written.push(transcriptKeyFor(other.id));
      await realFetch(
        `http://127.0.0.1:${(server.address() as AddressInfo).port}/api/v1/lectures/${other.id}/transcript/generate`,
        { method: 'POST', headers: helpers.bearer(colleague.id, Role.TEACHER, institution.id) },
      );
      await vi.waitFor(async () => {
        expect(await prisma.lecture.findUnique({ where: { id: other.id } })).toMatchObject({ transcriptStatus: 'FAILED' });
      });
    }
    expect(provider).toHaveBeenCalledTimes(2);
  });
});
