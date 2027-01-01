/** A speech-to-text job that died with its process can be started again. The provider is stubbed. */
import type { AddressInfo } from 'node:net';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { Role } from '@prisma/client';

const before = { STT_API_URL: process.env.STT_API_URL, STT_API_KEY: process.env.STT_API_KEY };
process.env.STT_API_URL = 'https://stt.invalid/v1';
process.env.STT_API_KEY = 'test-only';

const realFetch = globalThis.fetch;
vi.stubGlobal('fetch', (input: string | URL | Request, init?: RequestInit) =>
  String(input).startsWith('https://stt.invalid/') ? Promise.reject(new Error('stubbed')) : realFetch(input, init));

const helpers = await import('./helpers.js');
const { prisma } = await import('../../src/db.js');
const { createApp } = await import('../../src/app.js');
const server = createApp().listen(0);

let auth: Record<string, string>;
let offeringId: string;
const url = (path: string) => `http://127.0.0.1:${(server.address() as AddressInfo).port}/api/v1${path}`;
const read = async (path: string) => (await (await realFetch(url(path), { headers: auth })).json()) as { data: any };
const generate = (id: string) => realFetch(url(`/lectures/${id}/transcript/generate`), { method: 'POST', headers: auth });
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
});
