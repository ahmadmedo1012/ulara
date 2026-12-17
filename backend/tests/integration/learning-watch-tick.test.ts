/**
 * DB integration — r441 (N3): POST /api/v1/lectures/:id/watch, the
 * watch-tick handler, characterised END TO END against a REAL disposable
 * Postgres (real routes, real guards, real transactions — no prisma mocks,
 * the integration canon).
 *
 * The pure decision (`decideWatchState` + `clampWatchedSec` +
 * `watchProgressCompletes`) already carries its 5 unit characterisations
 * (tests/modules/learning-watch-state.test.ts); what had NO coverage was
 * the ROUTE: the row-lock transaction, the completion-transition side
 * effects (auto-attendance + enrollment progressPct recompute), the role
 * matrix through `assertOfferingAccess`, and the zod caps at the edge.
 * These tests PIN current behaviour (characterisation — the audit's
 * "tests first, fixes later" order): if one of these ever turns red after
 * an intentional change, the change updates the pin AND keeps the
 * invariant stated in the assertion text.
 *
 * Seeded the way the administration workflow would build it: institution →
 * faculty → department → course → offering (teacher) → lectures, with the
 * enrollment row created directly (status 'active' — the same state the
 * real POST /enrollments route produces).
 */
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { AddressInfo } from 'node:net';
import { Role } from '@prisma/client';

type Helpers = typeof import('./helpers.js');
type AppModule = typeof import('../../src/app.js');
type DbModule = typeof import('../../src/db.js');

let helpers: Helpers;
let prisma: DbModule['prisma'];
let baseUrl: string;
let server: ReturnType<ReturnType<AppModule['createApp']>['listen']>;

beforeAll(async () => {
  helpers = await import('./helpers.js');
  const appModule: AppModule = await import('../../src/app.js');
  const dbModule: DbModule = await import('../../src/db.js');
  prisma = dbModule.prisma;
  server = appModule.createApp().listen(0);
  baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});

afterAll(async () => {
  await new Promise<void>((resolve, reject) => {
    server.close((err) => (err ? reject(err) : resolve()));
  });
});

beforeEach(async () => {
  await helpers.truncateAll(prisma);
});

/** A watch POST through the real stack. */
async function tick(
  token: { authorization: string },
  lectureId: string,
  body: Record<string, unknown>,
): Promise<Response> {
  return fetch(`${baseUrl}/api/v1/lectures/${lectureId}/watch`, {
    method: 'POST',
    headers: { ...token, 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
}

/**
 * The authorization-relevant fixture chain (the journeys suite's shape,
 * trimmed to the watch surface): institution, actors + memberships,
 * faculty → department → course → offering (the teacher) → ONE lecture of
 * 600s duration (durationSec feeds the server-side completion rule), and
 * the student's ACTIVE enrollment row.
 */
async function seedWorld() {
  const teacher = await helpers.seedUser({ role: Role.TEACHER });
  const student = await helpers.seedUser({ role: Role.STUDENT });
  const quality = await helpers.seedUser({ role: Role.QUALITY });
  const institution = await helpers.seedInstitution();
  await helpers.seedMembership(teacher.id, institution.id, Role.TEACHER);
  await helpers.seedMembership(student.id, institution.id, Role.STUDENT);
  await helpers.seedMembership(quality.id, institution.id, Role.QUALITY);
  const faculty = await prisma.faculty.create({
    data: { name: 'كلية المشاهدة r441', city: 'طرابلس', institutionId: institution.id },
  });
  const department = await prisma.department.create({ data: { name: 'قسم المشاهدة r441', facultyId: faculty.id } });
  const course = await prisma.course.create({
    data: { code: `WT-${helpers.uniqueSuffix()}`, name: 'المشاهدة r441', departmentId: department.id, institutionId: institution.id },
  });
  const offering = await prisma.courseOffering.create({
    data: { courseId: course.id, teacherId: teacher.id, term: '2026-SPRING' },
  });
  const lecture = await prisma.lecture.create({
    data: { offeringId: offering.id, title: 'محاضرة المشاهدة r441', ordinal: 1, durationSec: 600, videoUrl: 'https://example.invalid/r441.mp4' },
  });
  const enrollment = await prisma.enrollment.create({
    data: { studentId: student.id, offeringId: offering.id, status: 'active', progressPct: 0 },
  });
  return { teacher, student, quality, institution, faculty, department, course, offering, lecture, enrollment };
}

describe('POST /api/v1/lectures/:id/watch — the watch-tick handler (real DB, real routes, real guards)', () => {
  it('W1 — the high-water clamp holds through the ROUTE: a later lower tick never rewinds stored progress', async () => {
    const w = await seedWorld();
    const first = await tick(helpers.bearer(w.student.id, Role.STUDENT, w.institution.id), w.lecture.id, { watchedSec: 500, totalSec: 600 });
    expect(first.status).toBe(200);
    // the response carries the saved row itself
    const firstBody = (await first.json()) as { data: { watchedSec: number; totalSec: number; completed: boolean } };
    expect(firstBody.data.watchedSec).toBe(500);

    // a client bug / clock skew tick at 100s must not erase the 500s
    const second = await tick(helpers.bearer(w.student.id, Role.STUDENT, w.institution.id), w.lecture.id, { watchedSec: 100, totalSec: 600 });
    expect(second.status).toBe(200);
    const row = await prisma.watchEvent.findUniqueOrThrow({ where: { lectureId_studentId: { lectureId: w.lecture.id, studentId: w.student.id } } });
    expect(row.watchedSec).toBe(500);
    expect(row.totalSec).toBe(600); // the tick's total rides along
    expect(row.completed).toBe(false); // 500/600 = 83% < 95% — not earned
  });

  it('W2 — the server decides completion: a claim below 95% is refused, the boundary at exactly 95% is earned', async () => {
    const w = await seedWorld();
    const stud = helpers.bearer(w.student.id, Role.STUDENT, w.institution.id);
    // 300/600 = 50%: the completed:true claim is REFUSED
    const claim = await tick(stud, w.lecture.id, { watchedSec: 300, totalSec: 600, completed: true });
    expect(claim.status).toBe(200);
    const refused = (await claim.json()) as { data: { completed: boolean } };
    expect(refused.data.completed).toBe(false);
    // …and the completion transition's side effect did NOT fire
    expect(await prisma.attendanceSession.count({ where: { offeringId: w.offering.id } })).toBe(0);

    // 570/600 = exactly 95% (integer cross-multiplication inside): earned
    const earned = await tick(stud, w.lecture.id, { watchedSec: 570, totalSec: 600, completed: true });
    expect(earned.status).toBe(200);
    const earnedBody = (await earned.json()) as { data: { completed: boolean } };
    expect(earnedBody.data.completed).toBe(true);
  });

  it('W3 — completed is monotonic and the auto-attendance transition fires exactly ONCE (idempotent re-post)', async () => {
    const w = await seedWorld();
    const stud = helpers.bearer(w.student.id, Role.STUDENT, w.institution.id);
    const complete = await tick(stud, w.lecture.id, { watchedSec: 600, totalSec: 600, completed: true });
    expect(complete.status).toBe(200);
    expect(((await complete.json()) as { data: { completed: boolean } }).data.completed).toBe(true);

    // the completion transition registered the student PRESENT on the
    // offering's attendance session for TODAY (the UTC calendar day)
    const session = await prisma.attendanceSession.findFirstOrThrow({ where: { offeringId: w.offering.id } });
    expect(session.topic).toBe('حضور افتراضي تلقائي');
    const records = await prisma.attendanceRecord.findMany({ where: { sessionId: session.id, studentId: w.student.id } });
    expect(records).toHaveLength(1);
    expect(records[0]!.status).toBe('PRESENT');
    expect(records[0]!.notes).toBe('تم تسجيله تلقائياً بعد إكمال مشاهدة المحاضرة المسجّلة');

    // re-posting completed:false at a lower mark: completed STAYS true,
    // watchedSec stays clamped at the high-water 600, and the attendance
    // record is still EXACTLY one (the transition never re-fires)
    const undo = await tick(stud, w.lecture.id, { watchedSec: 10, totalSec: 600, completed: false });
    expect(undo.status).toBe(200);
    const row = await prisma.watchEvent.findUniqueOrThrow({ where: { lectureId_studentId: { lectureId: w.lecture.id, studentId: w.student.id } } });
    expect(row.completed).toBe(true);
    expect(row.watchedSec).toBe(600);
    expect(await prisma.attendanceRecord.count({ where: { sessionId: session.id, studentId: w.student.id } })).toBe(1);
  });

  it('W4 — the completion transition recomputes enrollment.progressPct from watchEvents; a non-completing tick pays nothing', async () => {
    const w = await seedWorld();
    // a SECOND lecture in the same offering: 1 of 2 completed = 50%
    const lecture2 = await prisma.lecture.create({
      data: { offeringId: w.offering.id, title: 'محاضرة ثانية r441', ordinal: 2, durationSec: 600, videoUrl: 'https://example.invalid/r441b.mp4' },
    });
    const stud = helpers.bearer(w.student.id, Role.STUDENT, w.institution.id);

    // a below-threshold tick moves NOTHING on the enrollment row
    const partial = await tick(stud, w.lecture.id, { watchedSec: 200, totalSec: 600 });
    expect(partial.status).toBe(200);
    expect((await prisma.enrollment.findUniqueOrThrow({ where: { id: w.enrollment.id } })).progressPct).toBe(0);

    // completing lecture 1 → 1/2 = 50%
    const done1 = await tick(stud, w.lecture.id, { watchedSec: 600, totalSec: 600, completed: true });
    expect(done1.status).toBe(200);
    expect((await prisma.enrollment.findUniqueOrThrow({ where: { id: w.enrollment.id } })).progressPct).toBe(50);

    // completing lecture 2 → 2/2 = 100%
    const done2 = await tick(stud, lecture2.id, { watchedSec: 600, totalSec: 600, completed: true });
    expect(done2.status).toBe(200);
    expect((await prisma.enrollment.findUniqueOrThrow({ where: { id: w.enrollment.id } })).progressPct).toBe(100);
  });

  it('W5 — the role matrix through assertOfferingAccess: the OFFERING teacher and QUALITY record previews (no attendance), a stranger student is 403, an unknown lecture is 404', async () => {
    const w = await seedWorld();
    // the offering's teacher: allowed (taughtBy), records a watch row,
    // but the auto-attendance is STUDENT-only — no session appears
    const teacherTick = await tick(helpers.bearer(w.teacher.id, Role.TEACHER, w.institution.id), w.lecture.id, { watchedSec: 600, totalSec: 600, completed: true });
    expect(teacherTick.status).toBe(200);
    expect(await prisma.watchEvent.count({ where: { lectureId: w.lecture.id, studentId: w.teacher.id } })).toBe(1);
    expect(await prisma.attendanceSession.count({ where: { offeringId: w.offering.id } })).toBe(0);

    // QUALITY (oversight, read-only by design): allowed to record
    const qualityTick = await tick(helpers.bearer(w.quality.id, Role.QUALITY, w.institution.id), w.lecture.id, { watchedSec: 60, totalSec: 600 });
    expect(qualityTick.status).toBe(200);
    expect(await prisma.attendanceSession.count({ where: { offeringId: w.offering.id } })).toBe(0);

    // an UNENROLLED student of the same institution: 403 (offering
    // exists — the refusal is access, never existence-oracle wording)
    const stranger = await helpers.seedUser({ role: Role.STUDENT });
    await helpers.seedMembership(stranger.id, w.institution.id, Role.STUDENT);
    const strangerTick = await tick(helpers.bearer(stranger.id, Role.STUDENT, w.institution.id), w.lecture.id, { watchedSec: 60, totalSec: 600 });
    expect(strangerTick.status).toBe(403);
    expect(await prisma.watchEvent.count({ where: { studentId: stranger.id } })).toBe(0);

    // an unknown lecture id: the uniform 404, no row anywhere
    const ghost = await tick(helpers.bearer(w.student.id, Role.STUDENT, w.institution.id), helpers.unknownCuid(), { watchedSec: 60, totalSec: 600 });
    expect(ghost.status).toBe(404);
  });

  it('W6 — the zod edge: the 900_000s cap, negatives and unknown keys are 400 before any write', async () => {
    const w = await seedWorld();
    const stud = helpers.bearer(w.student.id, Role.STUDENT, w.institution.id);
    const over = await tick(stud, w.lecture.id, { watchedSec: 900_001, totalSec: 600 });
    expect(over.status).toBe(400);
    const negative = await tick(stud, w.lecture.id, { watchedSec: -1, totalSec: 600 });
    expect(negative.status).toBe(400);
    const extra = await tick(stud, w.lecture.id, { watchedSec: 60, totalSec: 600, replayHack: 1 });
    expect(extra.status).toBe(400); // .strict() — unknown keys rejected
    const missing = await tick(stud, w.lecture.id, { watchedSec: 60 });
    expect(missing.status).toBe(400);
    // none of the rejected ticks wrote a row
    expect(await prisma.watchEvent.count({ where: { lectureId: w.lecture.id, studentId: w.student.id } })).toBe(0);
  });
});
