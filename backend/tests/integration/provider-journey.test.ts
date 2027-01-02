/**
 * PROMPT 19 section 15: one training provider, from nothing to a certificate a
 * stranger can check, through the public API only. The database is touched for
 * two things the product cannot do itself yet: the platform OWNER account and
 * the institution-type catalog row.
 */
import { tripoliDayDow } from '../../src/lib/dates.js';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { AddressInfo } from 'node:net';
import { Role } from '@prisma/client';

type Helpers = typeof import('./helpers.js');
let helpers: Helpers;
let prisma: typeof import('../../src/db.js')['prisma'];
let baseUrl: string;
let server: ReturnType<ReturnType<typeof import('../../src/app.js')['createApp']>['listen']>;
type Actor = Record<string, string>;
let owner: Actor;
/** What the journey leaves behind for the refusal cases below. */
const made = {} as { admin: Actor; coach: Actor; trainee: Actor; institutionId: string; run: string; courseId: string; trainer: string; amna: string; salem: string; certificate: { id: string; code: string }; session: string };

beforeAll(async () => {
  helpers = await import('./helpers.js');
  const { createApp } = await import('../../src/app.js');
  prisma = (await import('../../src/db.js')).prisma;
  server = createApp().listen(0);
  baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  await helpers.truncateAll(prisma);
  await prisma.institutionType.upsert({
    where: { code: 'VOCATIONAL_TRAINING_CENTER' },
    update: {},
    create: { code: 'VOCATIONAL_TRAINING_CENTER', nameAr: 'مركز تدريب', sector: 'TECHNICAL_VOCATIONAL_PROFESSIONAL' },
  });
  const account = await helpers.seedUser({ role: Role.OWNER });
  owner = helpers.bearer(account.id, Role.OWNER);
});
afterAll(async () => {
  await new Promise<void>((resolve, reject) => server.close((err) => (err ? reject(err) : resolve())));
});

/** Every step states the status it needs, so a break names the step. */
async function call(step: string, expected: number, method: string, path: string, auth: Actor = {}, body?: unknown) {
  const res = await fetch(`${baseUrl}/api/v1${path}`, {
    method,
    headers: { ...auth, 'content-type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
  });
  const json = (await res.json()) as { data: any; error?: { message?: string } };
  expect(`${step}: ${res.status} ${json.error?.message ?? ''}`.trim()).toBe(`${step}: ${expected} ${json.error?.message ?? ''}`.trim());
  return json.data;
}

const PASSWORD = 'Journey-Pass-2026!x';
const signIn = async (step: string, email: string): Promise<Actor> => {
  const session = await call(step, 200, 'POST', '/auth/login', {}, { email, password: PASSWORD });
  return { authorization: `Bearer ${session.accessToken}` };
};
/** The admin hands over a link; the person chooses a password and signs in. */
async function firstSignIn(admin: Actor, userId: string, email: string): Promise<Actor> {
  const link = await call(`link for ${email}`, 201, 'POST', `/users/${userId}/reset-link`, admin);
  const token = new URL(link.url).searchParams.get('token');
  await call(`password of ${email}`, 200, 'POST', '/auth/reset-password', {}, { token, password: PASSWORD });
  return signIn(`sign-in of ${email}`, email);
}

const day = (offset: number, hour: number) => {
  const at = new Date();
  at.setUTCDate(at.getUTCDate() + offset);
  at.setUTCHours(hour, 0, 0, 0);
  return at.toISOString();
};
const person = (email: string, firstName: string) => ({ email, firstName, lastName: 'الليبي' });

describe('independent training provider', () => {
  it('runs a course from setup to a verifiable certificate', async () => {
    // Setup by the platform owner.
    const { institution } = await call('create institution', 201, 'POST', '/owner/institutions', owner, { name: 'مركز المسار للتدريب' });
    await call('classify', 200, 'PATCH', `/owner/institutions/${institution.id}/classification`, owner, { kindCode: 'VOCATIONAL_TRAINING_CENTER' });
    await call('provision admin', 201, 'POST', `/owner/institutions/${institution.id}/administrators`, owner, {
      mode: 'new', email: 'admin@masar.ly', password: PASSWORD, firstName: 'مدير', lastName: 'المسار',
    });
    const admin = await signIn('admin sign-in', 'admin@masar.ly');

    // Course, trainer, run, sessions.
    const course = await call('create course', 201, 'POST', '/courses', admin, { code: 'SAFE-1', name: 'السلامة المهنية' });
    const trainer = await call('add trainer', 201, 'POST', '/offerings/trainers', admin, { ...person('coach@masar.ly', 'خالد'), specialty: 'السلامة' });
    const run = await call('create run', 201, 'POST', '/offerings', admin, {
      courseId: course.id, teacherId: trainer.userId, term: 'دفعة 1', capacity: 2,
      startsAt: day(-10, 0), endsAt: day(-1, 23), deliveryMode: 'IN_PERSON', runStatus: 'OPEN',
    });
    const venue = await call('add venue', 201, 'POST', '/operations/facilities', admin, { nameAr: 'قاعة 1', type: 'CLASSROOM' });
    const sessions = [];
    for (const offset of [-5, -4]) {
      sessions.push(await call('add session', 201, 'POST', `/offerings/${run.id}/sessions`, admin, { startsAt: day(offset, 9), endsAt: day(offset, 11), facilityId: venue.id }));
    }
    // The venue is held: another trainer's session and a reservation are both refused.
    const second = await call('add second trainer', 201, 'POST', '/offerings/trainers', admin, { ...person('coach2@masar.ly', 'سعاد'), specialty: 'السلامة' });
    const clash = { startsAt: day(-5, 10), endsAt: day(-5, 12) };
    await call('venue clash between sessions', 409, 'POST', `/offerings/${run.id}/sessions`, admin, { ...clash, trainerId: second.userId, facilityId: venue.id });
    await call('venue clash with a reservation', 409, 'POST', '/operations/reservations', admin, { ...clash, facilityId: venue.id, purpose: 'اجتماع' });

    // Registration under capacity.
    const amna = await call('add first trainee', 201, 'POST', `/offerings/${run.id}/trainees`, admin, person('amna@example.ly', 'آمنة'));
    const salem = await call('add second trainee', 201, 'POST', `/offerings/${run.id}/trainees`, admin, person('salem@example.ly', 'سالم'));
    await call('third is over capacity', 409, 'POST', `/offerings/${run.id}/trainees`, admin, person('huda@example.ly', 'هدى'));

    // The trainer takes both roll calls; salem misses one.
    const coach = await firstSignIn(admin, trainer.userId, 'coach@masar.ly');
    const mine = await call('trainer sees the run', 200, 'GET', '/teacher/me/offerings', coach);
    expect(mine.map((o: { id: string }) => o.id)).toContain(run.id);
    for (const [i, session] of sessions.entries()) {
      await call('roll call', 200, 'POST', `/offerings/${run.id}/sessions/${session.id}/attendance`, coach, {
        records: [{ studentId: amna.userId, status: 'PRESENT' }, { studentId: salem.userId, status: i ? 'ABSENT' : 'PRESENT' }],
      });
    }

    // The trainee can follow along.
    const trainee = await firstSignIn(admin, amna.userId, 'amna@example.ly');
    const seats = await call('trainee enrolments', 200, 'GET', '/enrollments/me', trainee);
    expect(JSON.stringify(seats)).toContain(run.id);
    await call('trainee timetable', 200, 'GET', `/offerings/${run.id}/sessions`, trainee);
    await call('trainee attendance', 200, 'GET', `/offerings/${run.id}/attendance`, trainee);
    await call('trainee cannot certify', 403, 'GET', `/offerings/${run.id}/completion`, trainee);

    // Completion and the certificate.
    await call('set rule', 200, 'PUT', `/offerings/${run.id}/completion-rule`, admin, { minAttendancePct: 75 });
    const state = await call('completion', 200, 'GET', `/offerings/${run.id}/completion`, admin);
    expect(state.blocker).toBeNull();
    // The provider records its licence; nothing is issued until the platform checks it.
    await prisma.regulatoryAuthority.upsert({ where: { code: 'TEST_AUTHORITY' }, update: {}, create: { code: 'TEST_AUTHORITY', nameAr: 'جهة اختبار' } });
    const licence = await call('record licence', 201, 'POST', '/compliance/licenses', admin, { authorityCode: 'TEST_AUTHORITY', kind: 'OPERATING_PERMIT', licenseNumber: 'T-1' });
    await call('activate licence', 200, 'PATCH', `/compliance/licenses/${licence.id}`, admin, { status: 'ACTIVE' });
    const refused = (step: string) => call(step, 409, 'POST', `/offerings/${run.id}/certificates`, admin, { studentIds: [amna.userId] });
    await refused('unchecked licence');
    const seen = async () => (await call('owner reads licences', 200, 'GET', `/owner/institutions/${institution.id}/licenses`, owner))[0];
    const first = await seen();
    expect(first).toMatchObject({ licenseNumber: 'T-1', verifiedAt: null });
    const check = `/owner/licenses/${licence.id}/verification`;
    await call('provider cannot verify itself', 403, 'POST', check, admin, { verified: true, seenUpdatedAt: first.updatedAt });
    await call('owner verifies', 200, 'POST', check, owner, { verified: true, seenUpdatedAt: first.updatedAt });
    await call('edit after checking', 200, 'PATCH', `/compliance/licenses/${licence.id}`, admin, { licenseNumber: 'T-2' });
    await refused('edited licence');
    await call('stale check refused', 409, 'POST', check, owner, { verified: true, seenUpdatedAt: first.updatedAt });
    await call('owner verifies the edit', 200, 'POST', check, owner, { verified: true, seenUpdatedAt: (await seen()).updatedAt });
    await call('absentee refused', 409, 'POST', `/offerings/${run.id}/certificates`, admin, { studentIds: [salem.userId] });
    const [certificate] = await call('issue', 201, 'POST', `/offerings/${run.id}/certificates`, admin, { studentIds: [amna.userId] });

    // A stranger checks it.
    const checked = await call('verify', 200, 'GET', `/certificates/verify/${certificate.code}`);
    expect(checked).toMatchObject({ status: 'VALID', holderName: 'آمنة الليبي', institutionName: 'مركز المسار للتدريب', courseName: 'السلامة المهنية' });

    const held = await call('trainee certificates', 200, 'GET', '/me/attendance-certificates', trainee);
    expect(held).toEqual([expect.objectContaining({ code: certificate.code, courseName: 'السلامة المهنية', revokedAt: null })]);
    // The page that lists them loads for someone with no faculty or student profile.
    await call('trainee results page', 200, 'GET', '/me/results', trainee);
    const other = await firstSignIn(admin, salem.userId, 'salem@example.ly');
    expect(await call('classmate sees none', 200, 'GET', '/me/attendance-certificates', other)).toEqual([]);

    // The provider's own screens cope with a course that has no department.
    for (const own of ['/admin/courses', '/admin/users', '/offerings/runs?courseId=' + course.id]) {
      await call(`admin reads ${own}`, 200, 'GET', own, admin);
    }
    Object.assign(made, { admin, coach, trainee, institutionId: institution.id, run: run.id, courseId: course.id, trainer: trainer.userId, amna: amna.userId, salem: salem.userId, certificate, session: sessions[0].id });
  });

  it('carries materials, an assignment and an exam to the trainee and back', async () => {
    const { coach, trainee, admin, run } = made;
    await call('add material', 201, 'POST', `/offerings/${run}/materials`, coach, { name: 'دليل السلامة', type: 'PDF', url: 'https://example.ly/guide.pdf' });
    expect((await call('trainee materials', 200, 'GET', `/offerings/${run}/materials`, trainee))[0]).toMatchObject({ name: 'دليل السلامة' });
    expect(JSON.stringify(await call('my materials', 200, 'GET', '/me/materials', trainee))).toContain('دليل السلامة');

    const task = await call('set assignment', 201, 'POST', `/offerings/${run}/assignments`, coach, { title: 'تقرير مخاطر', type: 'HOMEWORK', dueAt: day(3, 12) });
    const handed = await call('hand in', 201, 'POST', `/offerings/${run}/assignments/${task.id}/submit`, trainee, { textAnswer: 'إجابتي' });
    await call('grade it', 200, 'POST', `/submissions/${handed.id}/grade`, coach, { grade: 80 });
    // The grade itself: an ungraded hand-in also carries the title, under pending.
    const results = await call('trainee results', 200, 'GET', '/me/results', trainee);
    expect(results.recentAssignments).toContainEqual(expect.objectContaining({ title: 'تقرير مخاطر', grade: 80 }));

    const category = await prisma.questionCategory.create({ data: { slug: 'safety', title: 'السلامة' } });
    const question = await call('add question', 201, 'POST', '/question-bank', coach, { categoryId: category.id, type: 'MCQ', prompt: 'ما أول خطوة؟', choices: ['الإبلاغ', 'التجاهل'], correctAnswer: 0 });
    // Approval needs a quality reviewer: the provider's admin does not hold it,
    // and only the platform owner can add one.
    const reviewer = await call('add reviewer', 201, 'POST', `/owner/institutions/${made.institutionId}/administrators`, owner, {
      mode: 'new', email: 'quality@masar.ly', password: PASSWORD, firstName: 'مراجع', lastName: 'الجودة', role: 'QUALITY',
    });
    expect(reviewer).toBeDefined();
    const quality = await signIn('reviewer sign-in', 'quality@masar.ly');
    await call('admin cannot approve', 403, 'POST', `/question-bank/${question.id}/moderate`, admin, { approve: true });
    await call('approve question', 200, 'POST', `/question-bank/${question.id}/moderate`, quality, { approve: true });
    const exam = await call('draft exam', 201, 'POST', '/exams/templates', coach, { offeringId: run, title: 'اختبار السلامة', questionIds: [question.id] });
    await call('approve exam', 200, 'POST', `/exams/templates/${exam.id}/moderate`, quality, { approve: true });
    await call('publish exam', 200, 'POST', `/exams/templates/${exam.id}/publish`, coach);
    const attempt = await call('start exam', 201, 'POST', `/exams/templates/${exam.id}/start`, trainee);
    await call('submit exam', 200, 'POST', `/exams/attempts/${attempt.attemptId ?? attempt.id}/submit`, trainee, { answers: [] });
    expect(JSON.stringify(await call('trainee exam record', 200, 'GET', '/exams/me', trainee))).toContain('اختبار السلامة');
  });

  it("opens the trainee's home page, which has no university record behind it", async () => {
    const trainee = await signIn('trainee home', 'amna@example.ly');
    const home = await call('dashboard', 200, 'GET', '/me/dashboard', trainee);
    expect(home.profile).toMatchObject({ year: null, gpa: 0, facultyName: null });
    expect(home.kpi).toMatchObject({ courseCount: 1, rank: 0, cohortSize: 0 });
    for (const path of ['/me/results', '/me/materials', '/me/resume', '/me/gaps', '/me/matrix', '/me/profile']) {
      await call(path, 200, 'GET', path, trainee);
    }
    // Outside a training provider, a student with no academic record is still an error.
    const where = { code: 'VOCATIONAL_TRAINING_CENTER' };
    const { id: kindId } = await prisma.institutionType.findUniqueOrThrow({ where });
    await prisma.institution.updateMany({ where: { kindId }, data: { kindId: null } });
    await call('no record, no provider', 404, 'GET', '/me/dashboard', trainee);
    await prisma.institution.updateMany({ where: { name: 'مركز المسار للتدريب' }, data: { kindId } });
  });

  it('lists the dated sessions ahead for the trainer and the trainee, and puts today on the home page', async () => {
    const coach = await signIn('trainer sessions', 'coach@masar.ly');
    const trainee = await signIn('trainee sessions', 'amna@example.ly');
    const seat = await prisma.enrollment.findFirstOrThrow({
      where: { student: { email: 'amna@example.ly' } },
      select: { offeringId: true, offering: { select: { course: { select: { institutionId: true } } } } },
    });
    const trainer = await prisma.user.findUniqueOrThrow({ where: { email: 'coach@masar.ly' } });
    const soon = await prisma.courseSession.create({
      data: {
        institutionId: seat.offering.course.institutionId, offeringId: seat.offeringId, trainerId: trainer.id,
        startsAt: new Date(Date.now() + 60_000), endsAt: new Date(Date.now() + 120_000), room: 'معمل',
      },
    });
    // Past sessions stay out; both sides see the one ahead.
    expect(await call('coach feed', 200, 'GET', '/me/sessions', coach)).toEqual([
      expect.objectContaining({ id: soon.id, status: 'SCHEDULED', as: 'TRAINER', courseName: 'السلامة المهنية', room: 'معمل' }),
    ]);
    expect(await call('trainee feed', 200, 'GET', '/me/sessions?days=1', trainee)).toEqual([
      expect.objectContaining({ id: soon.id, as: 'LEARNER' }),
    ]);
    // The provider's admin neither teaches nor holds the seat: their own feed is empty.
    expect(await call('admin feed', 200, 'GET', '/me/sessions', await signIn('admin feed sign-in', 'admin@masar.ly'))).toEqual([]);
    await prisma.courseSession.update({ where: { id: soon.id }, data: { cancelledAt: new Date() } });
    expect(await call('cancelled stays, marked', 200, 'GET', '/me/sessions', coach)).toEqual([
      expect.objectContaining({ id: soon.id, status: 'CANCELLED' }),
    ]);
    // The weekly slot on that day does not come back: the cancelled day has no class.
    const slot = await prisma.scheduleSlot.create({
      data: { offeringId: seat.offeringId, dayOfWeek: tripoliDayDow(soon.startsAt), startTime: '08:00', endTime: '09:00' },
    });
    const off = await call('home on a cancelled day', 200, 'GET', '/me/dashboard', trainee);
    expect(off.agenda.classes).toEqual([]);
    // A cancelled run keeps no weekly slot on any day, not only the cancelled session's.
    const tomorrow = new Date(Date.now() + 24 * 60 * 60 * 1000);
    const otherDay = tripoliDayDow(soon.startsAt) === tripoliDayDow(new Date()) ? tripoliDayDow(tomorrow) : tripoliDayDow(new Date());
    const other = await prisma.scheduleSlot.create({
      data: { offeringId: seat.offeringId, dayOfWeek: otherDay, startTime: '10:00', endTime: '11:00' },
    });
    await prisma.courseOffering.update({ where: { id: seat.offeringId }, data: { runStatus: 'CANCELLED' } });
    const gone = await call('home for a cancelled run', 200, 'GET', '/me/dashboard', trainee);
    expect(gone.agenda.classes).toEqual([]);
    await prisma.courseOffering.update({ where: { id: seat.offeringId }, data: { runStatus: null } });
    await prisma.scheduleSlot.deleteMany({ where: { id: { in: [slot.id, other.id] } } });
    await prisma.courseSession.update({ where: { id: soon.id }, data: { cancelledAt: null } });
    const home = await call('home today', 200, 'GET', '/me/dashboard', trainee);
    // Within two minutes of Tripoli midnight the session falls on tomorrow.
    expect(home.agenda.classes).toEqual([expect.objectContaining({ id: soon.id, room: 'معمل' })]);
    await prisma.courseSession.delete({ where: { id: soon.id } });
  });

  it('shows a stranger no identifiers, and needs a sign-in for everything else', async () => {
    const checked = await call('verify', 200, 'GET', `/certificates/verify/${made.certificate.code}`);
    expect(Object.keys(checked).sort()).toEqual(['courseName', 'holderName', 'institutionName', 'issuedAt', 'licenceVerifiedAtIssue', 'providerSuspended', 'revokedAt', 'runEndsAt', 'runStartsAt', 'status', 'type']);
    await call('unknown code', 404, 'GET', '/certificates/verify/AAAAAAAAAAAAAAAA');
    await call('anonymous completion', 401, 'GET', `/offerings/${made.run}/completion`);
    await call('anonymous add', 401, 'POST', `/offerings/${made.run}/trainees`, {}, person('x@example.ly', 'س'));
  });

  it('keeps a second provider and its people out', async () => {
    const { institution } = await call('second institution', 201, 'POST', '/owner/institutions', owner, { name: 'مركز آخر للتدريب' });
    await call('classify', 200, 'PATCH', `/owner/institutions/${institution.id}/classification`, owner, { kindCode: 'VOCATIONAL_TRAINING_CENTER' });
    await call('provision', 201, 'POST', `/owner/institutions/${institution.id}/administrators`, owner, {
      mode: 'new', email: 'admin@other.ly', password: PASSWORD, firstName: 'مدير', lastName: 'آخر',
    });
    const other = await signIn('other admin', 'admin@other.ly');
    await call('read completion', 403, 'GET', `/offerings/${made.run}/completion`, other);
    await call('read timetable', 404, 'GET', `/offerings/${made.run}/sessions`, other);
    await call('add trainee', 403, 'POST', `/offerings/${made.run}/trainees`, other, person('y@example.ly', 'ي'));
    await call('issue', 403, 'POST', `/offerings/${made.run}/certificates`, other, { studentIds: [made.amna] });
    await call('revoke', 403, 'POST', `/offerings/${made.run}/certificates/${made.certificate.id}/revoke`, other, { reason: 'محاولة' });
    await call('take over a trainee', 404, 'POST', `/users/${made.amna}/reset-link`, other);
    const course = await call('own course', 201, 'POST', '/courses', other, { code: 'X-1', name: 'أخرى' });
    await call('borrow the trainer', 400, 'POST', '/offerings', other, { courseId: course.id, teacherId: made.trainer, term: 'x', capacity: 5 });
  });

  it('holds the last seat under concurrent and repeated requests, and revokes publicly', async () => {
    const run = await call('one-seat run', 201, 'POST', '/offerings', made.admin, {
      courseId: made.courseId, teacherId: made.trainer, term: 'دفعة 2', capacity: 1, runStatus: 'OPEN',
    });
    const race = await Promise.all(['one@example.ly', 'two@example.ly', 'three@example.ly'].map((email) =>
      fetch(`${baseUrl}/api/v1/offerings/${run.id}/trainees`, {
        method: 'POST', headers: { ...made.admin, 'content-type': 'application/json' }, body: JSON.stringify(person(email, 'متسابق')),
      }).then((r) => r.status)));
    expect(race.sort()).toEqual([201, 409, 409]);
    expect(await prisma.enrollment.count({ where: { offeringId: run.id, status: 'active' } })).toBe(1);

    await call('trainer already booked then', 409, 'POST', `/offerings/${run.id}/sessions`, made.admin, { startsAt: day(-5, 10), endsAt: day(-5, 12), room: 'قاعة 2' });

    expect(await call('issue again', 201, 'POST', `/offerings/${made.run}/certificates`, made.admin, { studentIds: [made.amna] })).toEqual([]);
    await call('revoke', 200, 'POST', `/offerings/${made.run}/certificates/${made.certificate.id}/revoke`, made.admin, { reason: 'صدرت خطأ' });
    const checked = await call('verify revoked', 200, 'GET', `/certificates/verify/${made.certificate.code}`);
    expect(checked.status).toBe('REVOKED');
    expect(JSON.stringify(checked)).not.toContain('صدرت خطأ');
  });

  it('stops the provider\'s staff when the provider is suspended', async () => {
    await call('suspend', 200, 'PATCH', `/owner/institutions/${made.institutionId}`, owner, { status: 'SUSPENDED' });
    await call('owner cannot issue for it', 409, 'POST', `/offerings/${made.run}/certificates`, owner, { studentIds: [made.amna] });
    const issuedBefore = await call('still checkable', 200, 'GET', `/certificates/verify/${made.certificate.code}`);
    expect(issuedBefore).toMatchObject({ providerSuspended: true, licenceVerifiedAtIssue: true });
    await call('admin', 403, 'GET', `/offerings/${made.run}/completion`, made.admin);
    await call('admin adds', 403, 'POST', `/offerings/${made.run}/trainees`, made.admin, person('late@example.ly', 'متأخر'));
    await call('trainer feed', 403, 'GET', '/me/sessions', made.coach);
    await call('trainer roll call', 403, 'POST', `/offerings/${made.run}/sessions/${made.session}/attendance`, made.coach, {
      records: [{ studentId: made.salem, status: 'PRESENT' }],
    });
  });
});
