/** Institution context on staff routes. */
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { AddressInfo } from 'node:net';
import { Role } from '@prisma/client';
import { createApp } from '../../src/app.js';
import { bearer, db, seedInstitution, seedMembership, seedUser, truncateAll, uniqueSuffix } from './helpers.js';

let baseUrl: string;
let server: ReturnType<ReturnType<typeof createApp>['listen']>;
beforeAll(async () => {
  server = createApp().listen(0);
  baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api/v1`;
});
afterAll(async () => {
  await new Promise<void>((resolve, reject) => server.close((err) => (err ? reject(err) : resolve())));
});

async function api(auth: Record<string, string>, method: string, path: string, body?: unknown) {
  const res = await fetch(`${baseUrl}${path}`, {
    method,
    headers: { 'content-type': 'application/json', ...auth },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await res.text();
  return { status: res.status, data: text ? (JSON.parse(text) as { data: any }).data : null };
}

async function world(categoryId: string) {
  const institution = await seedInstitution();
  const person = async (role: Role) => {
    const user = await seedUser({ role });
    await seedMembership(user.id, institution.id, role);
    return { id: user.id, auth: bearer(user.id, role, institution.id) };
  };
  const [admin, teacher, student, quality] = [await person(Role.ADMIN), await person(Role.TEACHER), await person(Role.STUDENT), await person(Role.QUALITY)];
  // The admin also holds the grants an institution can give for authoring and grading.
  for (const capability of ['EXAMS_AUTHOR', 'RESEARCH_GRADE_ANY'] as const) {
    await db().userPermission.create({ data: { userId: admin.id, capability } });
  }
  const course = await db().course.create({ data: { institutionId: institution.id, code: `C-${uniqueSuffix()}`, name: `مقرر ${institution.slug}` } });
  const offering = await db().courseOffering.create({ data: { courseId: course.id, teacherId: teacher.id, term: 't', capacity: 10 } });
  await db().enrollment.create({ data: { offeringId: offering.id, studentId: student.id } });
  const question = await db().question.create({
    data: { categoryId, type: 'MCQ', prompt: `سؤال ${institution.slug}`, choices: ['أ', 'ب'], correctAnswer: 1, authorId: teacher.id, isApproved: true },
  });
  const template = (status: 'PENDING_REVIEW' | 'PUBLISHED', scoped = true) =>
    db().examTemplate.create({
      data: {
        offeringId: scoped ? offering.id : null, title: 'اختبار', status, authorId: teacher.id,
        questions: { create: [{ questionId: question.id, order: 1 }] },
      },
    });
  const pending = await template('PENDING_REVIEW');
  const loose = await template('PENDING_REVIEW', false);
  const published = await template('PUBLISHED');
  const attempt = await db().examAttempt.create({
    data: { templateId: published.id, studentId: student.id, expiresAt: new Date(), maxScore: 1, status: 'SUBMITTED' },
  });
  const answer = await db().examAnswer.create({ data: { attemptId: attempt.id, questionId: question.id, choiceIndex: 0 } });
  const paper = await db().researchPaper.create({
    data: { studentId: student.id, offeringId: offering.id, institutionId: institution.id, title: 'بحث', abstract: 'ملخص', fileUrl: 'https://example.org/p.pdf', status: 'CHECKS_PASSED' },
  });
  const note = await db().paperAnnotation.create({ data: { paperId: paper.id, authorId: teacher.id, page: 1, comment: 'ملاحظة' } });
  const live = await db().liveSession.create({ data: { offeringId: offering.id, teacherId: teacher.id, title: 'حصة', scheduledAt: new Date(), status: 'LIVE', joinUrl: 'https://example.org/join' } });
  const lecture = await db().lecture.create({
    data: { offeringId: offering.id, title: 'محاضرة', videoUrl: 'https://example.org/v.mp4', transcriptStatus: 'DONE', transcriptUrl: 'https://example.org/t.vtt' },
  });
  const checkpoint = await db().lectureCheckpoint.create({
    data: { lectureId: lecture.id, triggerSec: 1, question: 'سؤال', options: ['أ', 'ب'], correctIndex: 1 },
  });
  return { checkpoint, course, institution, admin, teacher, student, quality, offering, question, pending, loose, published, attempt, answer, paper, note, live, lecture };
}

let a: Awaited<ReturnType<typeof world>>;
let b: Awaited<ReturnType<typeof world>>;
let categoryId: string;
beforeEach(async () => {
  await truncateAll(db());
  categoryId = (await db().questionCategory.create({ data: { slug: `g-${uniqueSuffix()}`, title: 'عام' } })).id;
  a = await world(categoryId);
  b = await world(categoryId);
});

const ids = (rows: { id: string }[]) => rows.map((r) => r.id);
/** Refused or not found. */
const denied = async (auth: Record<string, string>, method: string, path: string, body?: unknown) =>
  expect([403, 404], `${method} ${path}`).toContain((await api(auth, method, path, body)).status);

describe('question bank', () => {
  it('asks for an authoring or moderation capability', async () => {
    await denied(a.student.auth, 'GET', '/question-bank');
    await denied(a.student.auth, 'GET', '/question-bank/categories');
  });

  it('lists and counts by institution', async () => {
    const bank = await api(a.teacher.auth, 'GET', '/question-bank');
    expect(ids(bank.data)).toEqual([a.question.id]);
    const cats = await api(a.teacher.auth, 'GET', '/question-bank/categories');
    expect(cats.data.map((c: any) => c._count.questions)).toEqual([1]);
  });

  it('builds and moderates by institution', async () => {
    const body = (questionId: string) => ({ offeringId: b.offering.id, title: 'قالب', questionIds: [questionId] });
    expect((await api(b.teacher.auth, 'POST', '/exams/templates', body(a.question.id))).status).toBe(400);
    expect((await api(b.teacher.auth, 'POST', '/exams/templates', body(b.question.id))).status).toBe(201);
    await denied(b.quality.auth, 'POST', `/question-bank/${a.question.id}/moderate`, { approve: false });
    expect((await api(a.quality.auth, 'POST', `/question-bank/${a.question.id}/moderate`, { approve: true })).status).toBe(200);
  });
});

describe('exam templates and attempts', () => {
  it('queues by institution', async () => {
    const queue = await api(a.quality.auth, 'GET', '/exams/moderation-queue');
    expect(ids(queue.data).sort()).toEqual([a.pending.id, a.loose.id].sort());
  });

  it('reads and decisions follow the institution', async () => {
    for (const template of [a.published, a.pending, a.loose]) {
      await denied(b.admin.auth, 'GET', `/exams/templates/${template.id}`);
      await denied(b.teacher.auth, 'GET', `/exams/templates/${template.id}`);
    }
    await denied(b.admin.auth, 'PATCH', `/exams/templates/${a.pending.id}`, { title: 'غيره' });
    await denied(b.quality.auth, 'POST', `/exams/templates/${a.loose.id}/moderate`, { approve: true });
    await denied(b.admin.auth, 'GET', `/exams/templates/${a.published.id}/attempts`);
    await denied(b.admin.auth, 'POST', `/exams/attempts/${a.attempt.id}/grade`, { answers: [{ answerId: a.answer.id, isCorrect: true }] });
  });

  it('serves the owning institution', async () => {
    for (const auth of [a.admin.auth, a.teacher.auth]) {
      for (const template of [a.published, a.loose]) {
        expect((await api(auth, 'GET', `/exams/templates/${template.id}`)).status).toBe(200);
      }
    }
    expect((await api(a.admin.auth, 'PATCH', `/exams/templates/${a.pending.id}`, { title: 'عنوان' })).status).toBe(200);
    expect((await api(a.admin.auth, 'GET', `/exams/templates/${a.published.id}/attempts`)).status).toBe(200);
    expect((await api(a.admin.auth, 'POST', `/exams/attempts/${a.attempt.id}/grade`, { answers: [{ answerId: a.answer.id, isCorrect: true }] })).status).toBe(200);
  });
});

describe('research, live sessions and transcripts', () => {
  it('follow the institution', async () => {
    await denied(b.admin.auth, 'POST', `/research/${a.paper.id}/grade`, { grade: 1 });
    await denied(b.admin.auth, 'GET', `/research/${a.paper.id}/annotations`);
    await denied(b.admin.auth, 'POST', `/research/${a.paper.id}/annotations`, { page: 1, comment: 'x y z' });
    await denied(b.admin.auth, 'DELETE', `/research/annotations/${a.note.id}`);
    await db().researchPaper.update({ where: { id: a.paper.id }, data: { status: 'GRADED' } });
    await denied(b.admin.auth, 'POST', `/research/${a.paper.id}/publish`);
    expect(ids((await api(b.admin.auth, 'GET', '/live/sessions')).data)).toEqual([b.live.id]);
    await denied(b.admin.auth, 'GET', `/lectures/${a.lecture.id}/transcript/status`);
    await denied(b.teacher.auth, 'GET', `/lectures/${a.lecture.id}/transcript/status`);
    await denied(b.admin.auth, 'POST', `/lectures/${a.lecture.id}/transcript/generate`);
  });

  it('serves the owning institution', async () => {
    expect((await api(a.admin.auth, 'GET', `/research/${a.paper.id}/annotations`)).status).toBe(200);
    expect((await api(a.admin.auth, 'POST', `/research/${a.paper.id}/grade`, { grade: 15 })).status).toBe(200);
    expect((await api(a.admin.auth, 'POST', `/research/${a.paper.id}/publish`)).status).toBe(200);
    expect((await api(a.admin.auth, 'DELETE', `/research/annotations/${a.note.id}`)).status).toBe(200);
    expect(ids((await api(a.admin.auth, 'GET', '/live/sessions')).data)).toEqual([a.live.id]);
    expect((await api(a.teacher.auth, 'GET', `/lectures/${a.lecture.id}/transcript/status`)).status).toBe(200);
  });
});

describe('runs seen by oversight roles', () => {
  const tick = { watchedSec: 5, totalSec: 10, completed: false };
  const calls = () =>
    [
      [`/live/sessions/${a.live.id}/join`, {}],
      [`/lectures/${a.lecture.id}/watch`, tick],
      [`/lectures/${a.lecture.id}/checkpoints/${a.checkpoint.id}/answer`, { answerIndex: 1 }],
    ] as const;
  const courseHits = async (auth: Record<string, string>) =>
    (await api(auth, 'GET', `/search/global?q=${encodeURIComponent(a.institution.slug)}`)).data.courses.length;

  it('follow the institution', async () => {
    for (const auth of [b.admin.auth, b.quality.auth]) {
      for (const [path, body] of calls()) await denied(auth, 'POST', path, body);
      expect(await courseHits(auth)).toBe(0);
      expect((await api(auth, 'GET', `/courses/${a.course.id}`)).data.offerings).toEqual([]);
    }
    expect(await db().attendanceRecord.count()).toBe(0);
    expect(await db().watchEvent.count()).toBe(0);
  });

  it('serves the owning institution', async () => {
    for (const auth of [a.admin.auth, a.quality.auth]) {
      for (const [path, body] of calls()) expect((await api(auth, 'POST', path, body)).status, path).toBe(200);
      expect(await courseHits(auth)).toBe(1);
      expect(ids((await api(auth, 'GET', `/courses/${a.course.id}`)).data.offerings)).toEqual([a.offering.id]);
    }
  });
});

describe('catalogue and research register', () => {
  it('keeps a training provider\'s courses to its members', async () => {
    const kind = await db().institutionType.upsert({
      where: { code: 'PRIVATE_TRAINING_PROVIDER' },
      update: {},
      create: { code: 'PRIVATE_TRAINING_PROVIDER', nameAr: 'مزوّد', sector: 'TECHNICAL_VOCATIONAL_PROFESSIONAL' },
    });
    const listed = async (auth: Record<string, string>) => ids((await api(auth, 'GET', '/courses')).data);
    // A university catalogue stays readable from outside.
    expect(await listed(b.student.auth)).toContain(a.course.id);
    await db().institution.update({ where: { id: a.institution.id }, data: { kindId: kind.id } });
    for (const person of [b.admin, b.quality, b.teacher, b.student]) {
      expect(await listed(person.auth)).toEqual([b.course.id]);
      await denied(person.auth, 'GET', `/courses/${a.course.id}`);
    }
    expect(await listed(a.student.auth)).toContain(a.course.id);
    // A member stays a member while signed into their other institution.
    await db().membership.create({
      data: { userId: b.student.id, institutionId: a.institution.id, role: 'STUDENT' },
    });
    expect(await listed(b.student.auth)).toContain(a.course.id);
    expect((await api(b.student.auth, 'GET', `/courses/${a.course.id}`)).status).toBe(200);
    expect((await api(a.student.auth, 'GET', `/courses/${a.course.id}`)).status).toBe(200);
  });

  it('shows research projects and outputs to register readers only', async () => {
    const project = await db().researchProject.create({
      data: { institutionId: a.institution.id, titleAr: 'مشروع', budget: 100, notes: 'داخلي' },
    });
    for (const person of [a.student, a.teacher]) {
      for (const path of ['/research-projects', `/research-projects/${project.id}`, '/research-outputs']) {
        await denied(person.auth, 'GET', path);
      }
    }
    for (const person of [a.admin, a.quality]) {
      expect((await api(person.auth, 'GET', `/research-projects/${project.id}`)).status).toBe(200);
      expect((await api(person.auth, 'GET', '/research-outputs')).status).toBe(200);
    }
  });
});

describe('quality curriculum tree', () => {
  it('lists faculties and departments by name, whatever order they were added in', async () => {
    for (const name of ['ت', 'أ', 'ب']) {
      const faculty = await db().faculty.create({ data: { name, city: 'طرابلس', institutionId: a.institution.id } });
      for (const department of ['ج', 'ا']) await db().department.create({ data: { name: department, facultyId: faculty.id } });
    }
    const res = await api(a.quality.auth, 'GET', '/quality/curriculum');
    expect(res.status).toBe(200);
    expect(res.data.map((f: { name: string }) => f.name)).toEqual(['أ', 'ب', 'ت']);
    for (const f of res.data) expect(f.departments.map((d: { name: string }) => d.name)).toEqual(['ا', 'ج']);
  });
});

describe('equipment register', () => {
  it('shows values and notes to register readers only', async () => {
    await db().equipment.create({
      data: { institutionId: a.institution.id, nameAr: 'جهاز', value: 100, notes: 'داخلي' },
    });
    for (const person of [a.student, a.teacher]) await denied(person.auth, 'GET', '/operations/equipment');
    for (const person of [a.admin, a.quality]) {
      expect((await api(person.auth, 'GET', '/operations/equipment')).data).toHaveLength(1);
    }
  });
});

describe('reported capabilities', () => {
  it('follow a membership lowered after the token was issued', async () => {
    const mine = async () => (await api(a.admin.auth, 'GET', '/me/permissions')).data as unknown as {
      capabilities: string[];
    };
    expect((await mine()).capabilities).toContain('RESEARCH_PROJECTS_MANAGE');
    await db().membership.updateMany({
      where: { userId: a.admin.id, institutionId: a.institution.id },
      data: { role: 'TEACHER' },
    });
    expect((await mine()).capabilities).not.toContain('RESEARCH_PROJECTS_MANAGE');
  });
});

describe('write checks', () => {
  it('follow a membership lowered after the token was issued', async () => {
    const writes = async () => [
      (await api(a.admin.auth, 'POST', '/operations/equipment', { nameAr: 'جهاز' })).status,
      (await api(a.admin.auth, 'POST', '/operations/facilities', { nameAr: 'معمل', type: 'LABORATORY' })).status,
      (await api(a.admin.auth, 'POST', '/research-projects', { titleAr: 'مشروع بحثي' })).status,
      // A role gate with no capability behind it.
      (await api(a.admin.auth, 'GET', '/enrollments')).status,
    ];
    expect(await writes()).toEqual([201, 201, 201, 200]);
    await db().membership.updateMany({
      where: { userId: a.admin.id, institutionId: a.institution.id },
      data: { role: 'TEACHER' },
    });
    expect(await writes()).toEqual([403, 403, 403, 403]);
  });
});

describe('a token older than a membership change', () => {
  it('does not keep its role after removal, or without a chosen institution', async () => {
    const announce = async (auth: Record<string, string>) =>
      (await api(auth, 'POST', '/announcements', { title: 'إعلان', body: 'نص الإعلان', scope: 'PLATFORM' })).status;
    await db().membership.updateMany({ where: { userId: a.admin.id }, data: { isActive: false } });
    expect(await announce(a.admin.auth)).toBe(403);
    await db().membership.updateMany({ where: { userId: a.quality.id }, data: { role: 'STUDENT' } });
    const contextless = bearer(a.quality.id, 'QUALITY');
    expect((await api(contextless, 'GET', '/quality/overview')).status).toBe(403);
  });

  it('is lowered for role checks written inside the route', async () => {
    const edit = async () => (await api(a.admin.auth, 'PATCH', `/users/${a.student.id}`, { firstName: 'اسم' })).status;
    expect(await edit()).toBe(200);
    await db().membership.updateMany({ where: { userId: a.admin.id }, data: { role: 'TEACHER' } });
    expect(await edit()).toBe(403);
  });
});
