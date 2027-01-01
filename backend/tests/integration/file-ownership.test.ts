/** A stored file belongs to whoever named it first: a later row elsewhere that copies the path grants nothing. Real DB and routes. */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { rm } from 'node:fs/promises';
import { resolve } from 'node:path';
import type { AddressInfo } from 'node:net';
import { Role } from '@prisma/client';

type Helpers = typeof import('./helpers.js');
let helpers: Helpers;
let prisma: typeof import('../../src/db.js')['prisma'];
let baseUrl: string;
let server: ReturnType<ReturnType<typeof import('../../src/app.js')['createApp']>['listen']>;

type Actor = { id: string; auth: Record<string, string> };
type Side = { institutionId: string; teacher: Actor; student: Actor; offeringId: string; lectureId: string };
const w = {} as { home: Side; away: Side };
const stored: string[] = [];

const call = async (method: string, path: string, actor: Actor, body?: unknown) => {
  const res = await fetch(`${baseUrl}/api/v1${path}`, {
    method,
    headers: { ...actor.auth, 'content-type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  await res.arrayBuffer();
  return res.status;
};
const get = (url: string, actor: Actor) => call('GET', url.replace('/api/v1', ''), actor);
const put = async (key: string) => {
  const { getStorage } = await import('../../src/lib/storage.js');
  stored.push(key);
  await getStorage().put(key, Buffer.from('%PDF-1.4 test'));
};

beforeAll(async () => {
  helpers = await import('./helpers.js');
  const { createApp } = await import('../../src/app.js');
  prisma = (await import('../../src/db.js')).prisma;
  server = createApp().listen(0);
  baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  await helpers.truncateAll(prisma);

  const side = async (code: string): Promise<Side> => {
    const institution = await helpers.seedInstitution();
    const member = async (role: Role): Promise<Actor> => {
      const user = await helpers.seedUser({ role });
      await helpers.seedMembership(user.id, institution.id, role);
      return { id: user.id, auth: helpers.bearer(user.id, role, institution.id) };
    };
    const teacher = await member(Role.TEACHER);
    const student = await member(Role.STUDENT);
    const faculty = await prisma.faculty.create({ data: { name: code, city: 'طرابلس', institutionId: institution.id } });
    const department = await prisma.department.create({ data: { name: code, facultyId: faculty.id } });
    const course = await prisma.course.create({
      data: { code, name: code, departmentId: department.id, institutionId: institution.id },
    });
    const offering = await prisma.courseOffering.create({ data: { courseId: course.id, teacherId: teacher.id, term: 'خريف' } });
    await prisma.enrollment.create({ data: { studentId: student.id, offeringId: offering.id, status: 'active' } });
    const lecture = await prisma.lecture.create({
      data: { offeringId: offering.id, title: code, videoUrl: 'https://youtu.be/dQw4w9WgXcQ' },
    });
    return { institutionId: institution.id, teacher, student, offeringId: offering.id, lectureId: lecture.id };
  };
  w.home = await side('HOME');
  w.away = await side('AWAY');
});

afterAll(async () => {
  // The local storage driver writes under ./storage.
  for (const key of stored) await rm(resolve('storage', key), { force: true });
  await new Promise<void>((done, fail) => server.close((err) => (err ? fail(err) : done())));
});

const material = (url: string) => ({ name: 'ملف', type: 'PDF', url });

describe('file ownership', () => {
  it('a transcript is served only through its own lecture', async () => {
    const { home, away } = w;
    const url = `/api/v1/files/lectures/${home.lectureId}.vtt`;
    await put(`lectures/${home.lectureId}.vtt`);
    await prisma.lecture.update({ where: { id: home.lectureId }, data: { transcriptUrl: url } });
    const patch = await call('PATCH', `/lectures/${away.lectureId}`, away.teacher, { videoUrl: url });
    // A row planted before this rule existed grants nothing either.
    await prisma.lecture.update({ where: { id: away.lectureId }, data: { videoUrl: url } });
    await prisma.lecture.update({ where: { id: home.lectureId }, data: { title: 'عنوان جديد' } });

    expect([patch, await get(url, away.teacher), await get(url, away.student)]).toEqual([403, 403, 403]);
    expect([await get(url, home.teacher), await get(url, home.student)]).toEqual([200, 200]);
  });

  it('a video stays with the institution that attached it first', async () => {
    const { home, away } = w;
    const url = '/api/v1/files/lectures/cfeedfacefeedfacefeedfacefeedface.mp4';
    await put('lectures/cfeedfacefeedfacefeedfacefeedface.mp4');
    expect(await call('PATCH', `/lectures/${home.lectureId}`, home.teacher, { videoUrl: url })).toBe(200);
    const copy = await call('POST', `/offerings/${away.offeringId}/lectures`, away.teacher, { title: 'نسخة', videoUrl: url });
    await prisma.lecture.create({ data: { offeringId: away.offeringId, title: 'مزروعة', videoUrl: url } });
    await prisma.lecture.update({ where: { id: home.lectureId }, data: { title: 'آخر' } });

    expect([copy, await get(url, away.teacher), await get(url, away.student)]).toEqual([403, 403, 403]);
    expect([await get(url, home.teacher), await get(url, home.student)]).toEqual([200, 200]);
  });

  it('an older lecture cannot be re-pointed to take over a colleague\'s video', async () => {
    const { home } = w;
    const user = await helpers.seedUser({ role: Role.TEACHER });
    await helpers.seedMembership(user.id, home.institutionId, Role.TEACHER);
    const other: Actor = { id: user.id, auth: helpers.bearer(user.id, Role.TEACHER, home.institutionId) };
    const first = await prisma.courseOffering.findUniqueOrThrow({
      where: { id: home.offeringId },
      select: { course: { select: { departmentId: true } } },
    });
    const course = await prisma.course.create({
      data: { code: 'OTHER', name: 'OTHER', departmentId: first.course.departmentId, institutionId: home.institutionId },
    });
    const run = await prisma.courseOffering.create({ data: { courseId: course.id, teacherId: user.id, term: 'خريف' } });
    // Made before the owner's lecture, so by row age it would come first.
    const older = await prisma.lecture.create({
      data: { offeringId: run.id, title: 'أقدم', videoUrl: 'https://youtu.be/dQw4w9WgXcQ', createdAt: new Date('2020-01-01') },
    });
    const url = '/api/v1/files/lectures/cdecafbaddecafbaddecafbaddecafbad.mp4';
    await put('lectures/cdecafbaddecafbaddecafbaddecafbad.mp4');
    expect(await call('PATCH', `/lectures/${home.lectureId}`, home.teacher, { videoUrl: url })).toBe(200);

    expect(await call('PATCH', `/lectures/${older.id}`, other, { videoUrl: url })).toBe(403);
    expect([await get(url, home.teacher), await get(url, home.student), await get(url, other)]).toEqual([200, 200, 403]);
  });

  it('a material copied into another institution grants nothing', async () => {
    const { home, away } = w;
    const url = '/api/v1/files/materials/home-notes.pdf';
    await put('materials/home-notes.pdf');
    await prisma.material.create({
      data: { offeringId: home.offeringId, uploaderId: home.teacher.id, name: 'ملف', type: 'PDF', url, sizeBytes: 1n },
    });
    const copy = await call('POST', `/offerings/${away.offeringId}/materials`, away.teacher, material(url));
    await prisma.material.create({
      data: { offeringId: away.offeringId, uploaderId: away.teacher.id, name: 'مزروع', type: 'PDF', url, sizeBytes: 1n },
    });

    expect([copy, await get(url, away.teacher), await get(url, away.student)]).toEqual([403, 404, 404]);
    expect([await get(url, home.teacher), await get(url, home.student)]).toEqual([200, 200]);
  });

  it("a paper cannot be claimed by submitting someone else's file", async () => {
    const { home, away } = w;
    const url = '/api/v1/files/papers/home-thesis.pdf';
    await put('papers/home-thesis.pdf');
    await prisma.researchPaper.create({
      data: { studentId: home.student.id, institutionId: home.institutionId, title: 'بحث', fileUrl: url },
    });
    const classmate = await helpers.seedUser({ role: Role.STUDENT });
    await helpers.seedMembership(classmate.id, home.institutionId, Role.STUDENT);
    const peer: Actor = { id: classmate.id, auth: helpers.bearer(classmate.id, Role.STUDENT, home.institutionId) };

    const claims = [
      await call('POST', '/me/research', away.student, { title: 'بحثي', fileUrl: url }),
      await call('POST', '/me/research', peer, { title: 'بحثي', fileUrl: url }),
    ];
    await prisma.researchPaper.create({
      data: { studentId: away.student.id, institutionId: away.institutionId, title: 'مزروع', fileUrl: url },
    });
    await prisma.researchPaper.create({
      data: { studentId: peer.id, institutionId: home.institutionId, title: 'مزروع', fileUrl: url },
    });

    // An encoded spelling reads the same bytes, so it is refused too.
    claims.push(await call('POST', '/me/research', away.student, { title: 'مرمز', fileUrl: '/api/v1/files/papers/home%2Dthesis.pdf' }));
    const { paperReadsOwnFile } = await import('../../src/lib/file-owner.js');
    expect(await paperReadsOwnFile({ fileUrl: url, studentId: away.student.id, institutionId: away.institutionId })).toBe(false);
    expect(await paperReadsOwnFile({ fileUrl: url, studentId: home.student.id, institutionId: home.institutionId })).toBe(true);

    expect([...claims, await get(url, away.student), await get(url, peer)]).toEqual([403, 403, 403, 404, 404]);
    expect(await get(url, home.student)).toBe(200);
  });
});
