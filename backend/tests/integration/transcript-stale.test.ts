/** A speech-to-text job that died with its process can be started again. The provider is stubbed. */
import type { AddressInfo } from 'node:net';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { Role } from '@prisma/client';

const before = { STT_API_URL: process.env.STT_API_URL, STT_API_KEY: process.env.STT_API_KEY };
process.env.STT_API_URL = 'https://stt.invalid/v1';
process.env.STT_API_KEY = 'test-only';

const realFetch = globalThis.fetch;
let provider: () => Promise<Response> = () => Promise.reject(new Error('stubbed'));
vi.stubGlobal('fetch', (input: string | URL | Request, init?: RequestInit) =>
  String(input).startsWith('https://stt.invalid/') ? provider() : realFetch(input, init));

const helpers = await import('./helpers.js');
const { prisma } = await import('../../src/db.js');
const { createApp } = await import('../../src/app.js');
const { getStorage, buildStorageKey } = await import('../../src/lib/storage.js');
const server = createApp().listen(0);

let auth: Record<string, string>;
// Generation is rate-limited per user, so the later cases call as an admin.
let admin: Record<string, string>;
let offeringId: string;
const url = (path: string) => `http://127.0.0.1:${(server.address() as AddressInfo).port}/api/v1${path}`;
const read = async (path: string) => (await (await realFetch(url(path), { headers: auth })).json()) as { data: any };
/** The transcript a player would get: the file the row names, through the serving route. */
const served = async (id: string) => {
  const { transcriptUrl } = await prisma.lecture.findUniqueOrThrow({ where: { id } });
  const res = await realFetch(new URL(transcriptUrl!, url('/')), { headers: auth });
  expect(res.status).toBe(200);
  return res.text();
};
const generate = (id: string, headers = auth) => realFetch(url(`/lectures/${id}/transcript/generate`), { method: 'POST', headers });
const minutesAgo = (n: number) => new Date(Date.now() - n * 60_000);
const lecture = (transcriptStartedAt: Date | null, transcriptStatus: 'QUEUED' | 'RUNNING' = 'RUNNING') =>
  prisma.lecture.create({
    data: { offeringId, title: 'محاضرة', videoUrl: 'https://example.invalid/v.mp4', transcriptStatus, transcriptStartedAt },
  });

beforeAll(async () => {
  await helpers.truncateAll(prisma);
  const institution = await helpers.seedInstitution();
  const teacher = await helpers.seedUser({ role: Role.TEACHER });
  await helpers.seedMembership(teacher.id, institution.id, Role.TEACHER);
  const course = await prisma.course.create({ data: { code: 'ST-1', name: 'محاسبة', institutionId: institution.id } });
  offeringId = (await prisma.courseOffering.create({ data: { courseId: course.id, teacherId: teacher.id, term: 'خريف' } })).id;
  auth = helpers.bearer(teacher.id, Role.TEACHER, institution.id);
  const manager = await helpers.seedUser({ role: Role.ADMIN });
  await helpers.seedMembership(manager.id, institution.id, Role.ADMIN);
  admin = helpers.bearer(manager.id, Role.ADMIN, institution.id);
});

afterAll(async () => {
  vi.unstubAllGlobals();
  for (const [key, value] of Object.entries(before)) {
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
  await new Promise<void>((done, fail) => server.close((err) => (err ? fail(err) : done())));
});

describe('stale transcript jobs', () => {
  it('reads a dead job as failed on every lecture read and starts it again', async () => {
    for (const startedAt of [minutesAgo(11), null]) {
      const dead = await lecture(startedAt);
      const listed = (await read(`/offerings/${offeringId}/lectures`)).data.find((l: any) => l.id === dead.id);
      const full = (await read(`/offerings/${offeringId}/full`)).data.lectures.find((l: any) => l.id === dead.id);
      const one = (await read(`/lectures/${dead.id}`)).data;
      const status = (await read(`/lectures/${dead.id}/transcript/status`)).data;
      for (const row of [listed, full, one, status]) {
        expect(row.transcriptStatus).toBe('FAILED');
        expect(row.transcriptError).toContain('أعد المحاولة');
        expect(row).not.toHaveProperty('transcriptStartedAt');
      }
      expect((await generate(dead.id)).status).toBe(202);
      // The new job runs after the response and fails on its own (no stored file).
      await vi.waitFor(async () => {
        expect((await read(`/lectures/${dead.id}/transcript/status`)).data.transcriptError).toBe('تعذّر قراءة ملف المحاضرة من التخزين.');
      });
    }
  });

  it('leaves a live job alone', async () => {
    const live = await lecture(minutesAgo(5), 'QUEUED');
    expect((await read(`/lectures/${live.id}/transcript/status`)).data.transcriptStatus).toBe('QUEUED');
    expect((await generate(live.id)).status).toBe(409);
  });

  it('starts one job when two requests arrive together', async () => {
    const dead = await lecture(minutesAgo(30));
    const codes = (await Promise.all([generate(dead.id), generate(dead.id)])).map((r) => r.status).sort();
    expect(codes).toEqual([202, 409]);
    await vi.waitFor(async () => {
      expect((await prisma.lecture.findUniqueOrThrow({ where: { id: dead.id } })).transcriptStatus).toBe('FAILED');
    });
  });

  it('lets a manual upload end a running job', async () => {
    const running = await lecture(minutesAgo(1));
    const put = await realFetch(url(`/lectures/${running.id}/transcript`), {
      method: 'PUT',
      headers: { ...auth, 'content-type': 'application/json' },
      body: JSON.stringify({ content: 'WEBVTT\n\n00:00:00.000 --> 00:00:02.000\nنص\n' }),
    });
    expect(put.status).toBe(201);
    const status = (await read(`/lectures/${running.id}/transcript/status`)).data;
    expect(status.transcriptStatus).toBe('DONE');
    expect(status.transcriptError).toBeNull();
    expect((await prisma.lecture.findUniqueOrThrow({ where: { id: running.id } })).transcriptStartedAt).toBeNull();
  });

  it('drops a late provider answer after a manual upload', async () => {
    const name = 'late-answer.mp4';
    await getStorage().put(buildStorageKey('lectures', name), Buffer.from('video'));
    const row = await prisma.lecture.create({ data: { offeringId, title: 'محاضرة', videoUrl: `/api/v1/files/lectures/${name}` } });
    let answer!: (r: Response) => void;
    const asked = new Promise<void>((called) => {
      provider = () => new Promise<Response>((done) => { answer = done; called(); });
    });
    expect((await generate(row.id)).status).toBe(202);
    await asked;
    await realFetch(url(`/lectures/${row.id}/transcript`), {
      method: 'PUT',
      headers: { ...auth, 'content-type': 'application/json' },
      body: JSON.stringify({ content: 'WEBVTT\n\n00:00:00.000 --> 00:00:02.000\nmanual\n' }),
    });
    answer(new Response(JSON.stringify({ duration: 2, segments: [{ start: 0, end: 2, text: 'machine' }] })));
    await new Promise((done) => setTimeout(done, 500));
    expect(await served(row.id)).toContain('manual');
  });

  const machine = () =>
    Promise.resolve(new Response(JSON.stringify({ duration: 2, segments: [{ start: 0, end: 2, text: 'machine' }] })));
  const videoLecture = async (name: string) => {
    await getStorage().put(buildStorageKey('lectures', name), Buffer.from('video'));
    return prisma.lecture.create({ data: { offeringId, title: 'محاضرة', videoUrl: `/api/v1/files/lectures/${name}` } });
  };

  it('serves the transcript a job produced', async () => {
    const row = await videoLecture('served.mp4');
    provider = machine;
    expect((await generate(row.id, admin)).status).toBe(202);
    await vi.waitFor(async () => {
      expect((await prisma.lecture.findUniqueOrThrow({ where: { id: row.id } })).transcriptStatus).toBe('DONE');
    });
    expect(await served(row.id)).toContain('machine');
  });

  it('keeps a manual upload that lands while the job is writing its file', async () => {
    const row = await videoLecture('mid-write.mp4');
    const storage = getStorage();
    const put = storage.put.bind(storage);
    let jobKey = '';
    const spy = vi.spyOn(storage, 'put').mockImplementationOnce(async (key, bytes) => {
      jobKey = key;
      const upload = await realFetch(url(`/lectures/${row.id}/transcript`), {
        method: 'PUT',
        headers: { ...auth, 'content-type': 'application/json' },
        body: JSON.stringify({ content: 'WEBVTT\n\n00:00:00.000 --> 00:00:02.000\nmanual\n' }),
      });
      expect(upload.status).toBe(201);
      await put(key, bytes);
    });
    provider = machine;
    expect((await generate(row.id, admin)).status).toBe(202);
    await vi.waitFor(async () => {
      expect(jobKey).not.toBe('');
      expect(await storage.get(jobKey)).not.toBeNull();
    });
    await new Promise((done) => setTimeout(done, 500));
    spy.mockRestore();
    expect(await served(row.id)).toContain('manual');
  });
});
