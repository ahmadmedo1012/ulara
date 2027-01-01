import { Router } from 'express';
import { z } from 'zod';
import { idWindow } from '../../lib/pagination.js';
import { AttendanceStatus, Prisma, Role } from '@prisma/client';
import { prisma, withRetry } from '../../db.js';
import { authMiddleware } from '../middleware/auth.js';
import {
  resolveCallerInstitutionScope,
  institutionContextRequiredError,
  assertOfferingInCallerInstitution,
} from '../../lib/profile-scoping.js';
import { requireRole } from '../middleware/requireRole.js';
import { validate } from '../validate.js';
import { AppError } from '../../lib/errors.js';
import { utcDayStart } from '../../lib/dates.js';
import { extractPaperText } from '../../lib/pdf.js';
// r179b: the file-adjacent paper scan shares the files institution gate
// (no cycle: files.routes imports nothing from this file).
import { requireFileInstitutionScope } from './files.routes.js';
import { assertOwnsResearchPaper, assertOfferingAccess } from '../../lib/permissions.js';
import { attendancePctFromStatusCounts, AUTO_ATTENDANCE_NOTE } from '../../lib/risk.js';
import { totalAbsences, unrecordedAbsences } from '../../lib/unrecorded-attendance.js';
import { requireCapability } from '../middleware/requireCapability.js';
import { createRouteLimiter } from '../middleware/rateLimit.js';

export {
  decideWatchState,
  watchProgressCompletes,
  clampWatchedSec,
  SCANNABLE_PAPER_STATUSES,
  isPaperScannable,
  scanResultsFor,
  GRADEABLE_PAPER_STATUSES,
  isPaperGradeable,
  PUBLISHABLE_PAPER_STATUSES,
  isPaperPublishable,
  worstFirstMetricSort,
  stableSeed,
} from '../../modules/learning/learning-rules.js';
import {
  decideWatchState,
  SCANNABLE_PAPER_STATUSES,
  isPaperScannable,
  scanResultsFor,
  GRADEABLE_PAPER_STATUSES,
  isPaperGradeable,
  PUBLISHABLE_PAPER_STATUSES,
  isPaperPublishable,
  worstFirstMetricSort,
  stableSeed,
} from '../../modules/learning/learning-rules.js';
import { lectureNumberShift, numberedFromOne } from '../../lib/lecture-number.js';
import { withLiveTranscriptStatus } from '../../lib/transcript-job.js';

import { assertMayNameFile, paperReadsOwnFile } from '../../lib/file-owner.js';
const router = Router();
router.use(authMiddleware);

/**
 * Helper — convert Decimal columns to Numbers for JSON.
 * Exported for unit tests (pure logic, no DB). Prisma Decimals always
 * expose toNumber() in-process; there is deliberately no serialized-shape
 * fallback because these handlers only ever see live Prisma rows.
 */
export function decToNum<T>(o: T): T {
  if (o === null || o === undefined) return o;
  if (typeof o === 'object') {
    // Pass-through for native types we shouldn't traverse.
    if (o instanceof Date) return o;
    if (Array.isArray(o)) return o.map(decToNum) as never;
    // Prisma Decimal exposes toNumber() — convert to plain number.
    const obj = o as unknown as { toNumber?: () => number };
    if (typeof obj.toNumber === 'function') {
      return obj.toNumber() as never;
    }
    const out: Record<string, unknown> = {};
    for (const k of Object.keys(o as object)) out[k] = decToNum((o as Record<string, unknown>)[k]);
    return out as never;
  }
  return o;
}

// ════════════════════════════════════════════════════════════════
// Lectures (per offering)
// ════════════════════════════════════════════════════════════════
router.get('/offerings/:id/full', async (req, res, next) => {
  try {
    const id = req.params.id!;
    await assertOfferingAccess(id, req.user!.id, req.user!.role);
    // r179 (phase-5): the oversight roles whose per-row guard bypasses
    // ownership (ADMIN/QUALITY) are pinned to their DB-verified
    // institution by the Course→institutionId chain (404 for a foreign
    // offering — never leak existence). STUDENT/TEACHER access is
    // already ownership-pinned (enrollment/teaching); OWNER is
    // platform-wide.
    await assertOfferingInCallerInstitution(id, req.user!, 'read');
    const offering = await prisma.courseOffering.findUnique({
      where: { id },
      include: {
        course: { include: { department: { include: { faculty: true } } } },
        teacher: { select: { id: true, firstName: true, lastName: true, avatarInitials: true, avatarColor: true } },
        schedule: true,
        materials: { orderBy: { createdAt: 'desc' }, take: 10 },
        // r142 (T1a-06): cap the assignments feed like every other
        // bounded read in this payload (audit P2-18 convention — 200 is
        // the offerings.routes.ts roster ceiling).
        assignments: { orderBy: { dueAt: 'asc' }, take: 200 },
        lectures: {
          // r152b (A5 P2): deterministic tiebreakers — ordinals are not
          // unique-constrained and legacy swaps could leave duplicates.
          orderBy: [{ ordinal: 'asc' }, { createdAt: 'asc' }, { id: 'asc' }],
          include: {
            _count: { select: { chapters: true, checkpoints: true } },
            watchEvents: req.user!.role === Role.STUDENT
              ? { where: { studentId: req.user!.id }, take: 1 }
              : false,
          },
        },
        _count: { select: { enrollments: true } },
      },
    });
    if (!offering) throw AppError.notFound();
    /* r164d (course flow): the STUDENT course home needs "which
     * lectures still have unanswered checkpoints" to aim its «التالي»
     * CTA and badge rows — the watchEvents relation above only knows
     * playback, and the per-checkpoint answers live in CheckpointAnswer
     * (upsert semantics: one row per (checkpoint, student)). ONE
     * bounded query covers the whole offering; staff keep the lean
     * payload (they have no answer rows to merge — the answer route
     * is STUDENT-gated, see checkpointAttemptsProjection). */
    const answeredByLecture = req.user!.role === Role.STUDENT && offering.lectures.length > 0
      ? answeredCheckpointsByLecture(await prisma.checkpointAnswer.findMany({
          where: {
            studentId: req.user!.id,
            checkpoint: { lectureId: { in: offering.lectures.map((l) => l.id) } },
          },
          select: { checkpoint: { select: { lectureId: true } } },
        }))
      : null;
    // Replace BigInt material sizes with strings for JSON compatibility.
    const lectures = numberedFromOne(offering.lectures).map(withLiveTranscriptStatus);
    const safe = {
      ...offering,
      materials: offering.materials.map((m) => ({ ...m, sizeBytes: m.sizeBytes.toString() })),
      lectures: answeredByLecture
        ? lectures.map((l) => ({ ...l, answeredCheckpoints: answeredByLecture.get(l.id) ?? 0 }))
        : lectures,
    };
    res.json({ data: decToNum(safe) });
  } catch (e) { next(e); }
});

/**
 * r164d (course flow): group CheckpointAnswer rows (selected as
 * `{ checkpoint: { lectureId } }`) into per-lecture answered counts.
 * Pure — exported for unit tests, no DB. Used by GET /offerings/:id/full
 * to project the STUDENT's `answeredCheckpoints` field per lecture.
 */
export function answeredCheckpointsByLecture(
  rows: Array<{ checkpoint: { lectureId: string } }>,
): Map<string, number> {
  const counts = new Map<string, number>();
  for (const row of rows) {
    const lectureId = row.checkpoint.lectureId;
    counts.set(lectureId, (counts.get(lectureId) ?? 0) + 1);
  }
  return counts;
}

router.get('/offerings/:id/lectures', async (req, res, next) => {
  try {
    const offeringId = req.params.id!;
    await assertOfferingAccess(offeringId, req.user!.id, req.user!.role);
    // r179 (phase-5): see GET /offerings/:id/full — the oversight bypass
    // is institution-pinned.
    await assertOfferingInCallerInstitution(offeringId, req.user!, 'read');
    const data = await prisma.lecture.findMany({
      where: { offeringId },
      // r152b (A5 P2): deterministic tiebreakers (see above).
      orderBy: [{ ordinal: 'asc' }, { createdAt: 'asc' }, { id: 'asc' }],
      include: {
        _count: { select: { chapters: true, checkpoints: true } },
        watchEvents: req.user!.role === Role.STUDENT
          ? { where: { studentId: req.user!.id } }
          : false,
      },
    });
    res.json({ data: numberedFromOne(data).map(withLiveTranscriptStatus) });
  } catch (e) { next(e); }
});

/**
 * r157 (W2-F7 / audit 6A5): answers projection for the GET
 * /lectures/:id checkpoints select. STUDENTs get a filtered relation —
 * only THEIR CheckpointAnswer rows, only the checkpointId field (never
 * answerIndex/correct — the player just needs "was it answered" to
 * seed its resume set; the attempts themselves are private). Every
 * other role gets false (no extra join on the teacher/oversight read;
 * a teacher's own preview answers were never written to begin with —
 * see the STUDENT gate in the answer route). Exported for unit tests.
 */
export function checkpointAttemptsProjection(role: Role, studentId: string) {
  if (role !== Role.STUDENT) return false;
  return {
    select: { checkpointId: true },
    where: { studentId },
  };
}

router.get('/lectures/:id', async (req, res, next) => {
  try {
    // Single fetch: the full lecture row already carries offeringId, so
    // the access gate below reads it off the result instead of paying
    // for a separate stub lookup first. Without the gate any
    // authenticated user could read any lecture's content.
    const lec = await prisma.lecture.findUnique({
      where: { id: req.params.id! },
      include: {
        offering: {
          include: {
            course: { include: { department: true } },
            teacher: { select: { id: true, firstName: true, lastName: true } },
          },
        },
        chapters: {
          // r152b (A5 P2): deterministic tiebreaker (no createdAt on
          // LectureChapter — the cuid id is the stable fallback).
          orderBy: [{ ordinal: 'asc' }, { id: 'asc' }],
          include: { concept: { select: { id: true, name: true } } },
        },
        checkpoints: {
          orderBy: { triggerSec: 'asc' },
          select: {
            id: true, triggerSec: true, question: true, options: true, conceptId: true,
            // r157 (W2-F7 / 6A5): students get their own answer ids back
            // so a resumed session can seed answeredCheckpointIds (never
            // re-quiz); teachers/oversight get false (see the helper).
            answers: checkpointAttemptsProjection(req.user!.role, req.user!.id),
            // hide correctIndex from the wire — answered via separate endpoint
          },
        },
        watchEvents: req.user!.role === Role.STUDENT
          ? { where: { studentId: req.user!.id }, take: 1 }
          : false,
      },
    });
    if (!lec) throw AppError.notFound();
    // Offering-level access gate before any lecture content is returned.
    await assertOfferingAccess(lec.offeringId, req.user!.id, req.user!.role);
    // r179 (phase-5): see GET /offerings/:id/full — the oversight bypass
    // is institution-pinned.
    await assertOfferingInCallerInstitution(lec.offeringId, req.user!, 'read');
    const shift = await lectureNumberShift(prisma, lec.offeringId);
    res.json({ data: { ...withLiveTranscriptStatus(lec), ordinal: lec.ordinal + shift } });
  } catch (e) { next(e); }
});

export const watchSchema = z.object({
  // r152b (A5 P3): cap both clocks — a crafted totalSec skewed the
  // platform-wide /quality/engagement completionRate to ~100% with one
  // POST. 900_000s ≈ 250h comfortably exceeds any real lecture (the
  // authored-duration bound is MAX_MEDIA_SEC = 86_400).
  watchedSec: z.number().int().nonnegative().max(900_000),
  totalSec: z.number().int().nonnegative().max(900_000),
  completed: z.boolean().optional(),
}).strict();



router.post('/lectures/:id/watch', validate(watchSchema), async (req, res, next) => {
  try {
    const { watchedSec, totalSec, completed } = req.body as z.infer<typeof watchSchema>;
    const lectureId = req.params.id!;
    const studentId = req.user!.id;

    // Enrollment check: students may only record watch progress for
    // lectures in offerings they are enrolled in. Teachers/admins/
    // quality can preview but should still be the offering's teacher
    // (or have oversight) — we run assertOfferingAccess so the auth
    // path is uniform. Without this guard any authenticated user
    // could fake attendance signals for any lecture.
    const lectureStub = await prisma.lecture.findUnique({
      where: { id: lectureId },
      // durationSec feeds the server-side completion rule (D9).
      select: { offeringId: true, durationSec: true },
    });
    if (!lectureStub) throw AppError.notFound();
    await assertOfferingAccess(lectureStub.offeringId, studentId, req.user!.role);
    await assertOfferingInCallerInstitution(lectureStub.offeringId, req.user!, 'read');

    // One transaction for the whole flow — prior-state read, high-water
    // clamp, watch-event upsert and both attendance upserts — so the
    // writes are atomic (no "completed but no attendance row" states).
    // Concurrent posts are serialized per lecture via a row lock (the
    // same pattern enrollments.routes uses for seat capacity); without
    // it two racing ticks could read the same prior row and the later
    // commit would rewind watchedSec.
    const ev = await prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM "Lecture" WHERE id = ${lectureId} FOR UPDATE`;
      const prior = await tx.watchEvent.findUnique({
        where: { lectureId_studentId: { lectureId, studentId } },
        select: { completed: true, watchedSec: true },
      });
      const { effectiveWatchedSec, nextCompleted } = decideWatchState(
        prior,
        { watchedSec, totalSec, completed },
        lectureStub.durationSec,
      );

      const saved = await tx.watchEvent.upsert({
        where: { lectureId_studentId: { lectureId, studentId } },
        create: {
          lectureId,
          studentId,
          watchedSec: effectiveWatchedSec,
          totalSec,
          completed: nextCompleted,
        },
        update: {
          watchedSec: effectiveWatchedSec,
          totalSec,
          completed: nextCompleted,
          lastSeenAt: new Date(),
        },
      });

      // Smart auto-attendance: when a recorded lecture transitions into
      // "fully watched" for the first time, register the student as PRESENT
      // on that day's attendance session for the offering. Spec calls this
      // out: "هل شاهد الطالب الدرس بالكامل" feeds the attendance signal.
      // The transition condition keeps it idempotent — re-posting a
      // completed lecture never fires it twice.
      if (req.user!.role === Role.STUDENT && nextCompleted && !prior?.completed) {
        // lectureStub already carries offeringId — no second lookup needed.
        // Bucket attendance by calendar day. The day-key lives on the UTC
        // data calendar (lib/dates.ts, audit 15-h P1-1): the FE roll-call
        // sends UTC-midnight dates and the seed writes utcDayStart too, so
        // the @@unique(offeringId, date) constraint can never split one
        // calendar day into two sessions on a non-UTC machine. On the UTC
        // deployment this is byte-identical to the old setHours(0,0,0,0)
        // computation — the implicit assumption is now explicit + tested.
        const today = utcDayStart(new Date());
        const session = await tx.attendanceSession.upsert({
          where: { offeringId_date: { offeringId: lectureStub.offeringId, date: today } },
          create: { offeringId: lectureStub.offeringId, date: today, topic: 'حضور افتراضي تلقائي' },
          update: {},
        });
        await tx.attendanceRecord.upsert({
          where: { sessionId_studentId: { sessionId: session.id, studentId } },
          create: { sessionId: session.id, studentId, status: 'PRESENT', notes: AUTO_ATTENDANCE_NOTE },
          update: {}, // don't overwrite if a teacher has already marked something
        });
      }

      // Progress truth (premium-polish P0-2): enrollment.progressPct is the
      // one number the dashboard donut, the course cards and the course
      // filters all read — while the course detail page derives its own %
      // from watchEvents. It used to be a frozen seed constant with no
      // writer, so the two surfaces openly contradicted each other (60% on
      // the card, 0% on the detail page) and the dashboard average could
      // never move. This recomputes it from the SAME source of truth the
      // detail page uses (completed watchEvents / all lectures in the
      // offering), inside the same transaction so a crash can't leave the
      // enrollment stale relative to its watch events. Scoped to STUDENT
      // (the only role with an enrollment row) and to completion
      // transitions — progressPct can only change the moment a lecture
      // flips completed, so watch ticks that don't complete anything pay
      // nothing here.
      if (req.user!.role === Role.STUDENT && nextCompleted !== (prior?.completed ?? false)) {
        const [totalLectures, completedLectures] = await Promise.all([
          tx.lecture.count({ where: { offeringId: lectureStub.offeringId } }),
          tx.watchEvent.count({
            where: {
              studentId,
              completed: true,
              lecture: { offeringId: lectureStub.offeringId },
            },
          }),
        ]);
        const pct = totalLectures === 0 ? 0 : Math.round((completedLectures / totalLectures) * 100);
        await tx.enrollment.updateMany({
          where: { studentId, offeringId: lectureStub.offeringId },
          data: { progressPct: pct },
        });
      }

      return saved;
    });

    res.json({ data: ev });
  } catch (e) { next(e); }
});

// answerIndex's upper bound is the checkpoint's actual options length,
// checked in the handler after the checkpoint is loaded (zod can't know it).
const answerSchema = z.object({ answerIndex: z.number().int().min(0) }).strict();

/**
 * Maximum checkpoint answers that count toward one (student, concept)
 * mastery row (r155a — audit finding 3). Attempts beyond the cap are
 * still graded and answered with full feedback; they simply stop
 * moving attempts / correct / level.
 */
export const MASTERY_ATTEMPT_CAP = 4;

export type MasteryUpdateDecision =
  | { counts: true; correctDelta: 0 | 1 }
  | { counts: false };

/**
 * Pure decision — does this checkpoint answer still count into the
 * (student, concept) mastery statistics? (r155a — audit finding 3:
 * mastery inflation guard.)
 *
 * Only the first MASTERY_ATTEMPT_CAP answers per (student, concept)
 * count. The response keeps disclosing correctIndex (that is the
 * pedagogical feedback — the "which option was right" moment), so an
 * unlimited retry loop could previously probe each option and then
 * drive level to 1.0 with unlimited correct-only retries. After the
 * cap, answers are graded and answered exactly as before, but the
 * counters stay frozen.
 *
 * `currentAttempts === null` means no row exists yet — the answer is
 * attempt #1 and counts. Right and wrong answers count EQUALLY toward
 * the cap (a learner must not reset the counter by answering wrong on
 * purpose), so `isCorrect` never changes whether an attempt counts —
 * it only becomes the `correct` delta / first-row seed level the
 * caller writes. Exported for unit tests.
 */
export function decideMasteryUpdate(
  currentAttempts: number | null,
  isCorrect: boolean,
): MasteryUpdateDecision {
  if (currentAttempts !== null && currentAttempts >= MASTERY_ATTEMPT_CAP) {
    return { counts: false };
  }
  return { counts: true, correctDelta: isCorrect ? 1 : 0 };
}

// Per-user route limiter (r155a): the answer endpoint discloses
// correctIndex by design (feedback), so a script probing every option
// needs bounded request velocity too — 20 answers / 60 s is generous
// for a human working through a lecture and closes the machine-gun
// probe path (the same createRouteLimiter treatment /me/lab-sessions
// and /research/:id/scan get).
router.post(
  '/lectures/:lid/checkpoints/:cid/answer',
  createRouteLimiter({ limit: 20 }),
  validate(answerSchema),
  async (req, res, next) => {
    try {
      const cp = await prisma.lectureCheckpoint.findUnique({
        where: { id: req.params.cid! },
        include: { lecture: { select: { offeringId: true } } },
      });
      if (!cp) throw AppError.notFound();
      // Enrollment check: same guard as the watch endpoint. Without
      // this, any student could inflate their StudentMastery for
      // concepts in courses they aren't enrolled in.
      await assertOfferingAccess(cp.lecture.offeringId, req.user!.id, req.user!.role);
      await assertOfferingInCallerInstitution(cp.lecture.offeringId, req.user!, 'read');
      // Validate the answer against THIS checkpoint's options length —
      // a hardcoded .max(10) accepted indices that point past the options.
      const optionCount = Array.isArray(cp.options) ? cp.options.length : 0;
      const answerIndex = (req.body as z.infer<typeof answerSchema>).answerIndex;
      if (answerIndex >= optionCount) {
        throw AppError.badRequest('رقم الإجابة المرسل غير صالح لهذا السؤال التفاعلي');
      }
      const correct = cp.correctIndex === answerIndex;

      // Update student mastery if checkpoint is concept-tagged.
      if (cp.conceptId && req.user!.role === Role.STUDENT) {
        // r155a: only the first MASTERY_ATTEMPT_CAP answers per
        // (student, concept) move the statistics — read the current
        // attempt count first, then upsert only while below the cap.
        // The answer's feedback below is identical either way.
        const prior = await prisma.studentMastery.findUnique({
          where: { studentId_conceptId: { studentId: req.user!.id, conceptId: cp.conceptId } },
          select: { attempts: true },
        });
        const decision = decideMasteryUpdate(prior?.attempts ?? null, correct);
        if (decision.counts) {
          // Atomic increment (upsert with {increment}) instead of a
          // read-modify-write, which lost concurrent answers on the same
          // concept. level is then recomputed from the post-increment row.
          await prisma.studentMastery.upsert({
            where: { studentId_conceptId: { studentId: req.user!.id, conceptId: cp.conceptId } },
            create: {
              studentId: req.user!.id,
              conceptId: cp.conceptId,
              level: decision.correctDelta,
              attempts: 1,
              correct: decision.correctDelta,
            },
            update: {
              attempts: { increment: 1 },
              correct: { increment: decision.correctDelta },
              lastUpdatedAt: new Date(),
            },
          });
          // NOTE: the level recompute below is deliberately a read-modify-write.
          // The increment above is atomic; the ratio recompute can interleave
          // with a concurrent answer and briefly store a stale ratio, but the
          // next answer always converges — cosmetic staleness only, not worth
          // a row lock on this hot path.
          const fresh = await prisma.studentMastery.findUnique({
            where: { studentId_conceptId: { studentId: req.user!.id, conceptId: cp.conceptId } },
            select: { attempts: true, correct: true },
          });
          if (fresh && fresh.attempts > 0) {
            await prisma.studentMastery.update({
              where: { studentId_conceptId: { studentId: req.user!.id, conceptId: cp.conceptId } },
              data: { level: Math.max(0, Math.min(1, fresh.correct / fresh.attempts)) },
            });
          }
        }
      }
      // r157 (W2-F7 / audit 6A5): persist the LAST answer (one row per
      // student+checkpoint, upsert) so a resumed session never re-quiz —
      // GET /lectures/:id projects these rows back as answers ids.
      // STUDENT-only: teachers/admins can preview-grade an answer (the
      // feedback contract below is identical) without writing answer
      // memory that would then follow THEIR user row. Response contract
      // unchanged — the upsert is a side effect, not a payload.
      if (req.user!.role === Role.STUDENT) {
        await prisma.checkpointAnswer.upsert({
          where: { checkpointId_studentId: { checkpointId: cp.id, studentId: req.user!.id } },
          create: {
            checkpointId: cp.id,
            studentId: req.user!.id,
            answerIndex,
            correct,
          },
          update: {
            answerIndex,
            correct,
            updatedAt: new Date(),
          },
        });
      }
      res.json({ data: { correct, correctIndex: cp.correctIndex, explanation: cp.explanation } });
    } catch (e) { next(e); }
  },
);

// ════════════════════════════════════════════════════════════════
// Educational Matrix (per-student)
// ════════════════════════════════════════════════════════════════
router.get('/me/profile', async (req, res, next) => {
  try {
    /* r179 (phase-5): profiles are per-membership — resolved in the
     * caller's DB-VERIFIED institution context only (the legacy
     * oldest-profile fallback is gone). STUDENT/TEACHER callers NEED
     * the context (403 INSTITUTION_CONTEXT_REQUIRED without one —
     * their academic identity is institution-scoped); ADMIN/QUALITY/
     * OWNER get an honest profile-less response without one (never a
     * guess). */
    const callerInstitution = await resolveCallerInstitutionScope(
      req.user!.id,
      req.user!.institutionId,
    );
    const isInstitutionalProfileRole =
      req.user!.role === Role.STUDENT || req.user!.role === Role.TEACHER;
    if (isInstitutionalProfileRole && !callerInstitution) {
      throw institutionContextRequiredError();
    }
    const user = await withRetry(() => prisma.user.findUnique({
      where: { id: req.user!.id },
      select: {
        id: true,
        email: true,
        firstName: true,
        lastName: true,
        role: true,
        avatarColor: true,
        avatarInitials: true,
        emailVerifiedAt: true,
        createdAt: true,
        studentProfiles: {
          where: callerInstitution
            ? { institutionId: callerInstitution }
            : { id: { in: [] } },
          take: 1,
          orderBy: { createdAt: 'asc' },
          include: {
            faculty: { select: { id: true, name: true, nameEn: true } },
            department: { select: { id: true, name: true, nameEn: true } },
          },
        },
        teacherProfiles: {
          where: callerInstitution
            ? { membership: { institutionId: callerInstitution } }
            : { id: { in: [] } },
          take: 1,
          orderBy: { createdAt: 'asc' },
          include: {
            department: { include: { faculty: { select: { name: true } } } },
          },
        },
      },
    }));
    if (!user) throw AppError.notFound();
    const studentProfile = user.studentProfiles[0] ?? null;
    const teacherProfile = user.teacherProfiles[0] ?? null;
    res.json({
      data: {
        id: user.id,
        email: user.email,
        firstName: user.firstName,
        lastName: user.lastName,
        role: user.role,
        avatarColor: user.avatarColor,
        avatarInitials: user.avatarInitials,
        emailVerifiedAt: user.emailVerifiedAt,
        createdAt: user.createdAt,
        student: studentProfile
          ? {
              universityId: studentProfile.universityId,
              year: studentProfile.year,
              gpa: Number(studentProfile.gpa ?? 0),
              totalXp: studentProfile.totalXp,
              level: studentProfile.level,
              faculty: studentProfile.faculty,
              department: studentProfile.department,
            }
          : null,
        teacher: teacherProfile
          ? {
              specialty: teacherProfile.specialty,
              rank: teacherProfile.rank,
              department: teacherProfile.department
                ? {
                    name: teacherProfile.department.name,
                    facultyName: teacherProfile.department.faculty?.name,
                  }
                : null,
            }
          : null,
      },
    });
  } catch (e) { next(e); }
});

router.get('/me/resume', async (req, res, next) => {
  try {
    if (req.user!.role !== Role.STUDENT) {
      res.json({ data: null });
      return;
    }
    // r179 (phase-5): the student's resume feed is institution-scoped —
    // a DB-verified context is REQUIRED (403 without one) and every
    // query below is pinned to it via the lecture → offering → course
    // and enrollment → offering → course chains.
    const studentInstitution = await resolveCallerInstitutionScope(
      req.user!.id,
      req.user!.institutionId,
    );
    if (!studentInstitution) throw institutionContextRequiredError();

    // 1. Most-recently-watched, not yet completed lecture takes priority.
    const recent = await prisma.watchEvent.findFirst({
      where: {
        studentId: req.user!.id,
        completed: false,
        lecture: { offering: { course: { institutionId: studentInstitution } } },
      },
      orderBy: { lastSeenAt: 'desc' },
      include: {
        lecture: {
          include: {
            offering: { include: { course: { select: { id: true, name: true, code: true, themeColor: true } } } },
          },
        },
      },
    });
    if (recent) {
      const pct = recent.totalSec > 0 ? Math.round((recent.watchedSec / recent.totalSec) * 100) : 0;
      res.json({
        data: {
          mode: 'continue',
          progressPct: pct,
          watchedSec: recent.watchedSec,
          lecture: {
            id: recent.lecture.id,
            title: recent.lecture.title,
            durationSec: recent.lecture.durationSec,
            ordinal: recent.lecture.ordinal + await lectureNumberShift(prisma, recent.lecture.offeringId),
            course: recent.lecture.offering.course,
            offeringId: recent.lecture.offeringId,
          },
        },
      });
      return;
    }

    // 2. No in-progress: first UNCOMPLETED lecture of an enrolled offering
    //    with lectures. Skipping already-completed lectures matters once a
    //    student finishes early ordinals — suggesting «المحاضرة 1» to a
    //    student who completed it yesterday is the exact class of
    //    dishonest affordance this endpoint exists to remove.
    const enrollments = await prisma.enrollment.findMany({
      // Active enrollments only — mirrors the platform-wide convention
      // (a non-active enrollment must not surface course content).
      // r179: pinned to the student's verified institution.
      where: {
        studentId: req.user!.id,
        status: 'active',
        offering: { course: { institutionId: studentInstitution } },
      },
      include: {
        offering: {
          include: {
            course: { select: { id: true, name: true, code: true, themeColor: true } },
            lectures: {
              // r152b (A5 P2): deterministic tiebreakers (see above).
              orderBy: [{ ordinal: 'asc' }, { createdAt: 'asc' }, { id: 'asc' }],
              include: {
                watchEvents: { where: { studentId: req.user!.id }, select: { completed: true } },
              },
            },
          },
        },
      },
    });
    for (const e of enrollments) {
      const lec = numberedFromOne(e.offering.lectures).find((l) => !l.watchEvents[0]?.completed);
      if (lec) {
        res.json({
          data: {
            mode: 'start',
            progressPct: 0,
            watchedSec: 0,
            lecture: {
              id: lec.id,
              title: lec.title,
              durationSec: lec.durationSec,
              ordinal: lec.ordinal,
              course: e.offering.course,
              offeringId: e.offering.id,
            },
          },
        });
        return;
      }
    }
    res.json({ data: null });
  } catch (e) { next(e); }
});


router.get('/me/matrix', async (req, res, next) => {
  try {
    if (req.user!.role !== Role.STUDENT) {
      res.json({ data: [] });
      return;
    }
    // r179 (phase-5): the mastery matrix is institution-scoped — a
    // DB-verified context is REQUIRED (403 without one) and the
    // enrollments/mastery reads are pinned to it.
    const studentInstitution = await resolveCallerInstitutionScope(
      req.user!.id,
      req.user!.institutionId,
    );
    if (!studentInstitution) throw institutionContextRequiredError();
    // Get all concepts across the student's actively enrolled courses, with mastery if any.
    const enrollments = await prisma.enrollment.findMany({
      where: {
        studentId: req.user!.id,
        status: 'active',
        offering: { course: { institutionId: studentInstitution } },
      },
      include: { offering: { include: { course: { include: { concepts: true } } } } },
    });
    const masteries = await prisma.studentMastery.findMany({
      where: {
        studentId: req.user!.id,
        concept: { course: { institutionId: studentInstitution } },
      },
    });
    const masteryByConcept = new Map(masteries.map((m) => [m.conceptId, m]));

    const data = enrollments.map((e) => ({
      courseId: e.offering.course.id,
      courseName: e.offering.course.name,
      courseCode: e.offering.course.code,
      themeColor: e.offering.course.themeColor,
      offeringId: e.offering.id,
      concepts: e.offering.course.concepts
        .sort((a, b) => a.ordinal - b.ordinal)
        .map((c) => {
          const m = masteryByConcept.get(c.id);
          return {
            id: c.id,
            name: c.name,
            level: m ? Number(m.level) : 0,
            attempts: m?.attempts ?? 0,
          };
        }),
    }));
    res.json({ data: decToNum(data) });
  } catch (e) { next(e); }
});

router.get('/me/gaps', async (req, res, next) => {
  try {
    if (req.user!.role !== Role.STUDENT) {
      res.json({ data: [] });
      return;
    }
    // r179 (phase-5): the learning-gaps feed is institution-scoped — a
    // DB-verified context is REQUIRED (403 without one); the mastery
    // read is pinned to it through concept → course.
    const studentInstitution = await resolveCallerInstitutionScope(
      req.user!.id,
      req.user!.institutionId,
    );
    if (!studentInstitution) throw institutionContextRequiredError();
    const masteries = await prisma.studentMastery.findMany({
      where: {
        studentId: req.user!.id,
        level: { lt: 0.6 },
        concept: { course: { institutionId: studentInstitution } },
      },
      include: {
        concept: {
          include: {
            course: { select: { id: true, name: true, themeColor: true } },
            chapters: {
              take: 1,
              include: { lecture: { select: { id: true, title: true } } },
            },
          },
        },
      },
      orderBy: { level: 'asc' },
      // Bounded read — the weakest 50 concepts are plenty for the
      // "learning gaps" surface.
      take: 50,
    });
    const data = masteries.map((m) => ({
      conceptId: m.conceptId,
      conceptName: m.concept.name,
      courseId: m.concept.course.id,
      courseName: m.concept.course.name,
      courseColor: m.concept.course.themeColor,
      level: Number(m.level),
      recommendedLectureId: m.concept.chapters[0]?.lecture.id ?? null,
      recommendedLectureTitle: m.concept.chapters[0]?.lecture.title ?? null,
    }));
    res.json({ data });
  } catch (e) { next(e); }
});

// ════════════════════════════════════════════════════════════════
// Research papers
// ════════════════════════════════════════════════════════════════
router.get('/me/research', async (req, res, next) => {
  try {
    /* r152b (A5 P2): the old non-student branch where:{} handed the
     * institution-wide archive (grades, feedback, plagiarism scores,
     * student names) to ANY staff token. Scope it like the sibling
     * /research/queue: TEACHER → only papers tied to offerings they
     * teach; QUALITY → the oversight view (they need it); ADMIN/OWNER
     * keep the institutional view. The FE consumers of this route are
     * student-only, so this branch is API-hygiene, not a UI change.
     * r179 (phase-5): STUDENT and the institutional oversight roles
     * (ADMIN/QUALITY) need a DB-verified context (403 without one) —
     * STUDENT papers are written under their verified institution, and
     * the oversight archive is pinned to the caller's institution.
     * OWNER keeps the platform-wide oversight view. */
    const role = req.user!.role;
    const callerInstitution = await resolveCallerInstitutionScope(
      req.user!.id,
      req.user!.institutionId,
    );
    if (
      (role === Role.STUDENT || role === Role.ADMIN || role === Role.QUALITY) &&
      !callerInstitution
    ) {
      throw institutionContextRequiredError();
    }
    const where =
      role === Role.STUDENT
        ? { studentId: req.user!.id, institutionId: callerInstitution! }
        : role === Role.TEACHER
          ? { offering: { teacherId: req.user!.id } }
          : role === Role.ADMIN || role === Role.QUALITY
            ? { institutionId: callerInstitution! }
            : {};
    const data = await prisma.researchPaper.findMany({
      where,
      // Explicit select: NEVER ship extractedText (full PDF text — huge).
      select: {
        id: true, studentId: true, reviewerId: true, offeringId: true,
        title: true, abstract: true, fileUrl: true, status: true,
        plagiarismPct: true, aiContentPct: true, grade: true, feedback: true,
        uploadedAt: true, scannedAt: true, gradedAt: true, publishedAt: true,
        student: { select: { id: true, firstName: true, lastName: true, avatarInitials: true } },
        reviewer: { select: { id: true, firstName: true, lastName: true } },
        offering: { include: { course: { select: { name: true, code: true } } } },
      },
      orderBy: { uploadedAt: 'desc' },
      // Non-students see a scoped archive — bound it.
      ...(role === Role.STUDENT ? {} : { take: 50 }),
    });
    res.json({ data: decToNum(data) });
  } catch (e) { next(e); }
});

const createPaperSchema = z.object({
  title: z.string().trim().min(3).max(280),
  abstract: z.string().trim().max(4000).optional(),
  offeringId: z.string().cuid().optional(),
  // Accept either an absolute URL or a path under our /api/v1/files/papers/ namespace.
  fileUrl: z.string()
    .trim()
    .max(500)
    .refine(
      (s) => /^https?:\/\//i.test(s) || s.startsWith('/api/v1/files/papers/'),
      { message: 'fileUrl must be a full URL or a /api/v1/files/papers/<filename>.pdf path' },
    )
    .optional(),
}).strict();

/**
 * Double-submit guard for paper uploads (audit 15-b P2-5): an identical
 * (student, title, fileUrl) upload inside this window 409s instead of
 * stacking a permanent duplicate in the grader queue — research papers
 * have no delete route, so a duplicate sits there forever. Re-uploading
 * the same title with a different file (a legitimate revision) stays
 * allowed, as does re-submitting the same file after the window.
 * Exported for unit tests.
 */
export const RESEARCH_DEDUPE_WINDOW_MS = 5 * 60 * 1000;

/** The dedupe lookup for POST /me/research. Exported for unit tests. */
export function recentDuplicatePaperWhere(
  studentId: string,
  title: string,
  fileUrl: string | null,
  now: Date,
): Prisma.ResearchPaperWhereInput {
  return {
    studentId,
    title,
    // null (never undefined) so Prisma matches file-less rows (IS NULL);
    // an undefined value would silently drop the filter entirely.
    fileUrl,
    uploadedAt: { gte: new Date(now.getTime() - RESEARCH_DEDUPE_WINDOW_MS) },
  };
}

// r176d (F-05a): the row-creating student write finally gets the
// per-user limiter its row-creating siblings already carry (scan 10/min,
// answers 20/min, lab-sessions 20/min) — the global IP limit alone let
// one account spam paper rows.
router.post('/me/research', createRouteLimiter({ limit: 10 }), validate(createPaperSchema), async (req, res, next) => {
  try {
    if (req.user!.role !== Role.STUDENT) throw AppError.forbidden();
    const body = req.body as z.infer<typeof createPaperSchema>;
    /* r179 (phase-5) minimal lead fix: the paper is submitted under the
     * student's VERIFIED institution context (the membership the
     * submission happens in — a user may hold profiles in several
     * institutions). Fail closed without a context. */
    const paperInstitutionId = await resolveCallerInstitutionScope(req.user!.id, req.user!.institutionId);
    if (!paperInstitutionId) {
      throw new AppError(
        'INSTITUTION_CONTEXT_REQUIRED',
        'حدّد المؤسسة أولًا — اختر مؤسستك ثم أعد المحاولة',
        403,
      );
    }
    // If the paper is tied to an offering, the student must be actively
    // enrolled in it — otherwise any offering id could be attached to
    // fake course affiliation.
    if (body.offeringId) {
      const enrolled = await prisma.enrollment.findFirst({
        where: { studentId: req.user!.id, offeringId: body.offeringId, status: 'active' },
        select: { id: true },
      });
      if (!enrolled) {
        throw new AppError('BAD_REQUEST', 'يجب أن تكون مسجلاً في هذا المقرر', 400);
      }
    }
    if (body.fileUrl) {
      await assertMayNameFile(body.fileUrl, { institutionId: paperInstitutionId, studentId: req.user!.id });
    }
    const created = await prisma.$transaction(async (tx) => {
      // Serialize per student (the watch-flow row-lock pattern): the FOR
      // UPDATE closes the double-submit TOCTOU — two racing POSTs can't
      // both pass the dedupe read, the loser blocks until the winner
      // commits and then sees the duplicate row (audit 15-b P2-5).
      await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${req.user!.id} FOR UPDATE`;
      const duplicate = await tx.researchPaper.findFirst({
        where: recentDuplicatePaperWhere(req.user!.id, body.title, body.fileUrl ?? null, new Date()),
        select: { id: true },
      });
      if (duplicate) {
        throw AppError.conflict('تم رفع هذه الورقة قبل قليل');
      }
      return tx.researchPaper.create({
        data: {
          ...body,
          studentId: req.user!.id,
          institutionId: paperInstitutionId,
          status: 'UPLOADED',
        },
      });
    });
    res.status(201).json({ data: created });
  } catch (e) { next(e); }
});

// Simulated plagiarism + AI-content scan. Picks deterministic-feeling values.
// Rate-limited: every run parses a full PDF (extractPaperText) — the
// limiter keeps abuse and accidental client loops off the parser.




router.post('/research/:id/scan', createRouteLimiter({ limit: 10 }), async (req, res, next) => {
  try {
    const id = req.params.id!;
    const paper = await prisma.researchPaper.findUnique({
      where: { id },
      // Narrow select — the scan needs the identity/ownership/status/file
      // fields only; never hydrate the potentially-megabyte extractedText
      // column for a precondition check.
      select: { id: true, studentId: true, fileUrl: true, status: true, institutionId: true },
    });
    if (!paper) throw AppError.notFound();
    // r179b (phase-5): the scan reads the paper's bytes through
    // extractPaperText — an institution-scoped file operation. The
    // paper row carries institutionId (the membership context it was
    // submitted under); it must match the caller's VERIFIED context
    // for every non-OWNER role. A foreign-institution paper is a 404
    // (indistinguishable from missing — no existence oracle); a
    // contextless institutional caller is a 403 CONTEXT_REQUIRED; a
    // forged/stale inst claim is a 403 CONTEXT_INVALID.
    const scanInstitutionId = await requireFileInstitutionScope(
      req.user!.id,
      req.user!.role,
      req.user!.institutionId,
    );
    if (scanInstitutionId !== null && paper.institutionId !== scanInstitutionId) {
      throw AppError.notFound();
    }
    // Students may only scan their own papers.
    if (req.user!.role === Role.STUDENT) {
      if (paper.studentId !== req.user!.id) throw AppError.forbidden();
    } else if (req.user!.role === Role.TEACHER) {
      // Teachers may only scan papers tied to offerings they teach — the
      // same per-row ownership rule the grade and publish steps enforce.
      await assertOwnsResearchPaper(id, req.user!.id, req.user!.role);
    } else if (req.user!.role !== Role.ADMIN && req.user!.role !== Role.OWNER) {
      throw AppError.forbidden();
    }
    // Refuse to re-scan papers already graded or published (fast path —
    // the conditional claim below is the race-safe backstop).
    if (!isPaperScannable(paper.status)) {
      throw AppError.conflict('لا يمكن إعادة فحص ورقة مصحّحة');
    }
    const { plagiarismPct, aiContentPct, passed } = scanResultsFor(paper.id);

    // Best-effort full-text extraction so the paper becomes searchable
    // in the library archive after scanning. Local files only (those
    // served by /api/v1/files/papers/...).
    const extractedText = (await paperReadsOwnFile(paper)) ? await extractPaperText(paper.fileUrl) : null;

    // Conditional claim (audit 15-b P1-3): the scan result only lands
    // while the paper is still in a scannable status. If a reviewer
    // graded and/or published the paper during the seconds-long
    // extraction above, the claim matches zero rows and this request
    // 409s — the PUBLISHED paper stays published. The old unconditional
    // update silently reverted it to CHECKS_* while publishedAt stayed
    // set, vanishing the paper from the public archive.
    const claim = await prisma.researchPaper.updateMany({
      where: { id, status: { in: [...SCANNABLE_PAPER_STATUSES] } },
      data: {
        status: passed ? 'CHECKS_PASSED' : 'CHECKS_FAILED',
        plagiarismPct,
        aiContentPct,
        scannedAt: new Date(),
        ...(extractedText ? { extractedText } : {}),
      },
    });
    if (claim.count === 0) throw AppError.conflict('لا يمكن إعادة فحص ورقة مصحّحة');
    // updateMany returns only a count — read the row back so the response
    // keeps the exact shape the unconditional update used to return.
    const updated = await prisma.researchPaper.findUnique({ where: { id } });
    if (!updated) throw AppError.notFound();
    res.json({ data: decToNum(updated) });
  } catch (e) { next(e); }
});

export const gradePaperSchema = z.object({
  grade: z.number().min(0).max(20),
  feedback: z.string().trim().max(4000).optional(),
}).strict();



/** RESEARCH_GRADE_ANY and oversight roles reach any paper of their own institution only. */
async function assertPaperInCallerInstitution(
  paperId: string,
  user: { id: string; role: Role; institutionId: string | null },
): Promise<void> {
  if (user.role === Role.OWNER) return;
  const institutionId = await requireFileInstitutionScope(user.id, user.role, user.institutionId);
  const paper = await prisma.researchPaper.findUnique({ where: { id: paperId }, select: { institutionId: true } });
  if (!paper || paper.institutionId !== institutionId) throw AppError.notFound('الورقة البحثية غير موجودة');
}

router.post('/research/:id/grade', requireCapability('RESEARCH_GRADE_OWN', 'RESEARCH_GRADE_ANY'), validate(gradePaperSchema), async (req, res, next) => {
  try {
    const id = req.params.id!;
    // Per-row ownership: teacher must own the offering the paper belongs to,
    // unless they hold RESEARCH_GRADE_ANY.
    await assertOwnsResearchPaper(id, req.user!.id, req.user!.role);
    await assertPaperInCallerInstitution(id, req.user!);
    // Status precondition (fast path): the scan step cannot be skipped,
    // and a published paper is final.
    const paper = await prisma.researchPaper.findUnique({
      where: { id },
      select: { status: true },
    });
    if (!paper) throw AppError.notFound();
    if (!isPaperGradeable(paper.status)) {
      throw AppError.conflict(
        paper.status === 'PUBLISHED'
          ? 'لا يمكن إعادة تصحيح ورقة منشورة'
          : 'يجب فحص الورقة قبل تصحيحها',
      );
    }
    // Conditional claim (audit 15-b P1-3): the grade only lands while the
    // paper is still in a gradeable status. If a concurrent publish
    // committed between the read above and this write, the claim matches
    // zero rows and this request 409s — instead of the old unconditional
    // update flipping PUBLISHED back to GRADED, silently un-publishing a
    // live archive paper.
    const claim = await prisma.researchPaper.updateMany({
      where: { id, status: { in: [...GRADEABLE_PAPER_STATUSES] } },
      data: {
        grade: req.body.grade,
        feedback: req.body.feedback,
        reviewerId: req.user!.id,
        status: 'GRADED',
        gradedAt: new Date(),
      },
    });
    // The only reachable claim failure (the fast-path read passed) is a
    // concurrent publish → PUBLISHED.
    if (claim.count === 0) throw AppError.conflict('لا يمكن إعادة تصحيح ورقة منشورة');
    // updateMany returns only a count — read the row back so the response
    // keeps the exact shape the unconditional update used to return.
    const updated = await prisma.researchPaper.findUnique({ where: { id } });
    if (!updated) throw AppError.notFound();
    res.json({ data: decToNum(updated) });
  } catch (e) { next(e); }
});

/**
 * The review queue's state set (r157 / 6A8 — the HIGH finding): the
 * queue used to filter ['CHECKS_PASSED','CHECKS_FAILED'] only, so a
 * GRADED paper vanished from the teacher's own queue the moment it
 * was graded — the "publish" affordance (which requires GRADED) then
 * pointed at a row the queue never shows, the FE's «جاهزة للنشر» KPI
 * read 0 forever, and the publish loop was dead end-to-end. GRADED
 * rides the queue until the paper is published (or re-graded).
 * Exported for unit tests + shared with the FE queue grammar.
 */
export const RESEARCH_QUEUE_STATUSES = ['CHECKS_PASSED', 'CHECKS_FAILED', 'GRADED'] as const;

/**
 * The review-queue scope for a role (r157 / 6A8): a TEACHER sees only
 * papers tied to offerings they teach (the same per-row ownership the
 * grade/publish steps enforce). r179 (phase-5): institutional
 * oversight callers (ADMIN/QUALITY) pass their DB-verified institution
 * — the queue is pinned to it (ResearchPaper.institutionId); an
 * OWNER/platform caller passes nothing and keeps the platform-wide
 * oversight view. Pure so the unit suite can pin BOTH branches — the
 * live route consumes this directly (never a re-inlined twin).
 */
export function researchQueueWhere(
  role: Role,
  userId: string,
  institutionId?: string | null,
): Prisma.ResearchPaperWhereInput {
  if (role === Role.TEACHER) {
    return { status: { in: [...RESEARCH_QUEUE_STATUSES] }, offering: { teacherId: userId } };
  }
  return {
    status: { in: [...RESEARCH_QUEUE_STATUSES] },
    ...(institutionId ? { institutionId } : {}),
  };
}

// Teacher / admin queue: papers passing checks, awaiting grade.
router.get('/research/queue', requireRole(Role.TEACHER, Role.ADMIN, Role.OWNER), async (req, res, next) => {
  try {
    /* r179 (phase-5): an ADMIN caller needs their DB-verified
     * institution context (403 without one) — the queue is pinned to
     * their institution. TEACHER rows stay ownership-pinned (offerings
     * they teach); OWNER keeps the platform-wide oversight queue. */
    const queueInstitution =
      req.user!.role === Role.ADMIN
        ? await resolveCallerInstitutionScope(req.user!.id, req.user!.institutionId)
        : null;
    if (req.user!.role === Role.ADMIN && !queueInstitution) {
      throw institutionContextRequiredError();
    }
    const data = await prisma.researchPaper.findMany({
      // Scoped like the teacher dashboard feed: a TEACHER sees only
      // papers tied to offerings they teach; ADMIN/OWNER keep the
      // oversight view (ADMIN pinned to their verified institution).
      // GRADED included (6A8) — the publish step is reachable from the
      // queue rows themselves.
      where: researchQueueWhere(req.user!.role, req.user!.id, queueInstitution),
      // Explicit select: NEVER ship extractedText (full PDF text — huge).
      select: {
        id: true, studentId: true, reviewerId: true, offeringId: true,
        title: true, abstract: true, fileUrl: true, status: true,
        plagiarismPct: true, aiContentPct: true, grade: true, feedback: true,
        uploadedAt: true, scannedAt: true, gradedAt: true, publishedAt: true,
        student: {
          select: {
            // No email — graders need name + avatar, not student PII.
            id: true, firstName: true, lastName: true, avatarInitials: true, avatarColor: true,
          },
        },
        offering: { include: { course: { select: { name: true, code: true } } } },
      },
      orderBy: { uploadedAt: 'desc' },
      take: 50,
    });
    res.json({ data: decToNum(data) });
  } catch (e) { next(e); }
});



// Publish a graded paper to the library.
router.post('/research/:id/publish', requireRole(Role.TEACHER, Role.ADMIN, Role.OWNER), async (req, res, next) => {
  try {
    const id = req.params.id!;
    // Per-row ownership check: a teacher may publish only papers tied to
    // offerings they teach. ADMIN/OWNER bypass via assertOwnsResearchPaper.
    await assertOwnsResearchPaper(id, req.user!.id, req.user!.role);
    await assertPaperInCallerInstitution(id, req.user!);
    // Fast-path precondition; the conditional claim below is the
    // race-safe backstop. Narrow select — status is all this handler
    // needs; never hydrate extractedText.
    const paper = await prisma.researchPaper.findUnique({
      where: { id },
      select: { status: true },
    });
    if (!paper) throw AppError.notFound();
    if (!isPaperPublishable(paper.status)) throw AppError.conflict('يجب تصحيح الورقة قبل نشرها');
    // Conditional claim (audit 15-b P1-3): the publish only lands while
    // the paper is still GRADED — a paper that left GRADED between the
    // read and this write 409s instead of being leapfrogged into the
    // public archive, and a re-publish of a PUBLISHED paper can never
    // move publishedAt.
    const claim = await prisma.researchPaper.updateMany({
      where: { id, status: { in: [...PUBLISHABLE_PAPER_STATUSES] } },
      data: { status: 'PUBLISHED', publishedAt: new Date() },
    });
    if (claim.count === 0) throw AppError.conflict('يجب تصحيح الورقة قبل نشرها');
    // updateMany returns only a count — read the row back so the response
    // keeps the exact shape the unconditional update used to return.
    const updated = await prisma.researchPaper.findUnique({ where: { id } });
    if (!updated) throw AppError.notFound();
    res.json({ data: decToNum(updated) });
  } catch (e) { next(e); }
});

// Public archive of published student papers — surfaces them in the library.
router.get('/research/published', async (req, res, next) => {
  try {
    /* r342 t14 (security sweep — cross-institution PII): the archive is
     * institution-scoped for every institutional role. The bytes gate
     * (files.routes accessiblePaperWhere) already pins even PUBLISHED
     * papers to the caller's institution — the listing must agree,
     * or it enumerates foreign tenants' papers (student names, grades,
     * reviewer feedback, plagiarism scores) whose PDFs then 404.
     * OWNER keeps the platform-wide oversight view (the queue's rule). */
    const archiveScope =
      req.user!.role === Role.OWNER
        ? null
        : await resolveCallerInstitutionScope(req.user!.id, req.user!.institutionId);
    if (req.user!.role !== Role.OWNER && !archiveScope) {
      throw institutionContextRequiredError();
    }
    const data = await withRetry(() => prisma.researchPaper.findMany({
      where: { status: 'PUBLISHED', ...(archiveScope ? { institutionId: archiveScope } : {}) },
      // Explicit select: NEVER ship extractedText (full PDF text — huge).
      select: {
        id: true, studentId: true, reviewerId: true, offeringId: true,
        title: true, abstract: true, fileUrl: true, status: true,
        plagiarismPct: true, aiContentPct: true, grade: true, feedback: true,
        uploadedAt: true, scannedAt: true, gradedAt: true, publishedAt: true,
        student: {
          select: { id: true, firstName: true, lastName: true, avatarInitials: true, avatarColor: true },
        },
        offering: { include: { course: { select: { name: true, code: true } } } },
      },
      orderBy: { publishedAt: 'desc' },
      take: 60,
    }));
    res.json({ data: decToNum(data) });
  } catch (e) { next(e); }
});

// ─── Cross-document search across published papers ──────────
// Searches title + abstract + extractedText (when available) and returns
// papers ranked by where the match occurred (title > abstract > body).
// For each match a contextual snippet is generated with the search term
// surrounded by `<mark>…</mark>` for the UI to render highlighted.
const SNIPPET_RADIUS = 80; // chars of context on each side of the first hit

export function buildSnippet(text: string, q: string): string | null {
  const lower = text.toLowerCase();
  const idx = lower.indexOf(q.toLowerCase());
  if (idx === -1) return null;
  const start = Math.max(0, idx - SNIPPET_RADIUS);
  const end = Math.min(text.length, idx + q.length + SNIPPET_RADIUS);
  const before = start === 0 ? '' : '…';
  const after = end === text.length ? '' : '…';
  const slice = text.slice(start, end);
  // Highlight ALL occurrences in the slice (not just the first one).
  const re = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi');
  const highlighted = slice.replace(re, (m) => `<mark>${m}</mark>`);
  return `${before}${highlighted}${after}`;
}

router.get('/research/search', async (req, res, next) => {
  try {
    // r342 t14: the search shares the archive's institution scope (see
    // /research/published above) — the snippet text of a foreign
    // institution's paper is extractedText, byte-for-byte cross-tenant.
    const searchScope =
      req.user!.role === Role.OWNER
        ? null
        : await resolveCallerInstitutionScope(req.user!.id, req.user!.institutionId);
    if (req.user!.role !== Role.OWNER && !searchScope) {
      throw institutionContextRequiredError();
    }
    // Cap the query at 120 chars — unbounded q flows straight into ILIKE
    // and into the highlight RegExp below.
    const q = String(req.query.q ?? '').trim().slice(0, 120);
    if (!q) {
      res.json({ data: [], meta: { query: '', total: 0 } });
      return;
    }
    if (q.length < 2) {
      res.json({ data: [], meta: { query: q, total: 0, error: 'too_short' } });
      return;
    }

    // ILIKE on three fields is sufficient at our demo scale and works for
    // both Arabic and English. Tsvector/GIN can be layered on top later
    // if the dataset grows.
    const where: Prisma.ResearchPaperWhereInput = {
      status: 'PUBLISHED',
      ...(searchScope ? { institutionId: searchScope } : {}),
      OR: [
        { title:         { contains: q, mode: 'insensitive' } },
        { abstract:      { contains: q, mode: 'insensitive' } },
        { extractedText: { contains: q, mode: 'insensitive' } },
      ],
    };
    // `total` is the true match count, not the page length — the result
    // list is capped at 50 rows but the meta must not lie about it.
    const [papers, total] = await withRetry(() => Promise.all([
      prisma.researchPaper.findMany({
        where,
        orderBy: { publishedAt: 'desc' },
        take: 50,
        // extractedText is selected for snippet generation ONLY — it is
        // stripped from the response payload below (it can be megabytes).
        select: {
          id: true, studentId: true, reviewerId: true, offeringId: true,
          title: true, abstract: true, fileUrl: true, status: true,
          plagiarismPct: true, aiContentPct: true, grade: true, feedback: true,
          uploadedAt: true, scannedAt: true, gradedAt: true, publishedAt: true,
          extractedText: true,
          student: {
            select: { id: true, firstName: true, lastName: true, avatarInitials: true, avatarColor: true },
          },
          offering: { include: { course: { select: { name: true, code: true } } } },
        },
      }),
      prisma.researchPaper.count({ where }),
    ]));

    type Match = 'title' | 'abstract' | 'body';
    const results = papers.map((p) => {
      let matchedIn: Match = 'body';
      let snippet: string | null = null;
      if (p.title.toLowerCase().includes(q.toLowerCase())) {
        matchedIn = 'title';
        snippet = buildSnippet(p.title, q);
      } else if (p.abstract && p.abstract.toLowerCase().includes(q.toLowerCase())) {
        matchedIn = 'abstract';
        snippet = buildSnippet(p.abstract, q);
      } else if (p.extractedText) {
        matchedIn = 'body';
        snippet = buildSnippet(p.extractedText, q);
      }

      const rank = matchedIn === 'title' ? 3 : matchedIn === 'abstract' ? 2 : 1;
      // Destructure extractedText out — never serialize full PDF text.
      const { extractedText: _omit, ...paperFields } = p;
      return { paper: paperFields, matchedIn, snippet, rank };
    });

    // Sort by rank (title first), then publishedAt desc.
    results.sort((a, b) => {
      if (a.rank !== b.rank) return b.rank - a.rank;
      const aDate = a.paper.publishedAt?.getTime() ?? 0;
      const bDate = b.paper.publishedAt?.getTime() ?? 0;
      return bDate - aDate;
    });

    const data = results.map((r) => ({
      ...decToNum(r.paper),
      matchedIn: r.matchedIn,
      snippet: r.snippet,
    }));

    res.json({ data, meta: { query: q, total } });
  } catch (e) { next(e); }
});

// ─── Paper annotations ────────────────────────────────────────
// Permission model (r169a: the offering teacher rides the review scope):
//   - GET: paper student, paper reviewer, the paper's offering TEACHER
//     (the same queue scope that hands them the paper to grade — a
//     teacher must be able to read the annotation thread BEFORE grading
//     sets reviewerId; the old gate 403'd the review modal on every
//     unassigned paper), ADMIN, QUALITY can read
//   - POST: TEACHER (paper reviewer OR the paper's offering teacher) or
//     ADMIN can write
//   - DELETE: only the annotation author or ADMIN

const annotationCreateSchema = z.object({
  page: z.number().int().min(1).max(2000),
  comment: z.string().trim().min(1).max(2000),
  color: z.string().regex(/^#[0-9A-Fa-f]{6}$/).optional(),
}).strict();

/**
 * r169a: annotation read access — pure so the unit suite can pin every
 * branch. The old inline gate admitted the paper student, the assigned
 * reviewer, and oversight roles only, which 403'd the offering teacher
 * on every fresh queue paper (the review modal and the document-viewer
 * annotations panel both fetch this thread BEFORE grading assigns
 * reviewerId). The offering-teacher branch mirrors researchQueueWhere —
 * the same scope that hands the teacher the paper to grade.
 */
export function canReadPaperAnnotations(args: {
  role: Role;
  userId: string;
  studentId: string;
  reviewerId: string | null;
  offeringTeacherId: string | null;
}): boolean {
  return (
    args.role === Role.ADMIN ||
    args.role === Role.OWNER ||
    args.role === Role.QUALITY ||
    args.studentId === args.userId ||
    args.reviewerId === args.userId ||
    (args.role === Role.TEACHER && args.offeringTeacherId === args.userId)
  );
}

/**
 * r169a: annotation write access — pure. The route middleware admits
 * TEACHER/ADMIN/OWNER; inside, a TEACHER must be the assigned reviewer
 * OR the paper's offering teacher (the queue-review scope) — writing
 * was previously impossible before the first grade landed reviewerId.
 */
export function canWritePaperAnnotations(args: {
  role: Role;
  userId: string;
  reviewerId: string | null;
  offeringTeacherId: string | null;
}): boolean {
  // Mirror of the route middleware (requireRole TEACHER/ADMIN/OWNER):
  // the pure form must not admit roles the live route rejects earlier.
  if (args.role !== Role.TEACHER && args.role !== Role.ADMIN && args.role !== Role.OWNER) return false;
  if (args.role === Role.ADMIN || args.role === Role.OWNER) return true;
  return (
    args.reviewerId === args.userId ||
    (args.role === Role.TEACHER && args.offeringTeacherId === args.userId)
  );
}

router.get('/research/:id/annotations', async (req, res, next) => {
  try {
    const paper = await prisma.researchPaper.findUnique({
      where: { id: req.params.id! },
      select: { studentId: true, reviewerId: true, offering: { select: { teacherId: true } } },
    });
    if (!paper) throw AppError.notFound();
    const role = req.user!.role;
    const uid = req.user!.id;
    if (
      !canReadPaperAnnotations({
        role,
        userId: uid,
        studentId: paper.studentId,
        reviewerId: paper.reviewerId,
        offeringTeacherId: paper.offering?.teacherId ?? null,
      })
    ) {
      throw AppError.forbidden('لا تملك صلاحية عرض الملاحظات على هذه الورقة');
    }
    if (role === Role.ADMIN || role === Role.QUALITY) await assertPaperInCallerInstitution(req.params.id!, req.user!);

    const data = await prisma.paperAnnotation.findMany({
      where: { paperId: req.params.id! },
      orderBy: [{ page: 'asc' }, { createdAt: 'asc' }],
      include: {
        author: { select: { id: true, firstName: true, lastName: true, role: true, avatarColor: true, avatarInitials: true } },
      },
    });
    res.json({ data });
  } catch (e) { next(e); }
});

router.post('/research/:id/annotations', requireRole(Role.TEACHER, Role.ADMIN, Role.OWNER), validate(annotationCreateSchema), async (req, res, next) => {
  try {
    const paper = await prisma.researchPaper.findUnique({
      where: { id: req.params.id! },
      select: { id: true, reviewerId: true, offering: { select: { teacherId: true } } },
    });
    if (!paper) throw AppError.notFound();
    // r169a: the offering teacher may annotate while reviewing — before
    // grading assigns reviewerId (the old gate only allowed the already
    // assigned reviewer, so the review modal's annotation thread was
    // write-dead on every fresh queue paper).
    if (
      !canWritePaperAnnotations({
        role: req.user!.role,
        userId: req.user!.id,
        reviewerId: paper.reviewerId,
        offeringTeacherId: paper.offering?.teacherId ?? null,
      })
    ) {
      throw AppError.forbidden('الملاحظات متاحة لمراجع الورقة أو أستاذ المقرر المرتبطة بها فقط');
    }
    if (req.user!.role === Role.ADMIN) await assertPaperInCallerInstitution(paper.id, req.user!);

    const created = await prisma.paperAnnotation.create({
      data: {
        paperId: paper.id,
        authorId: req.user!.id,
        page: req.body.page,
        comment: req.body.comment,
        color: req.body.color ?? null,
      },
      include: {
        author: { select: { id: true, firstName: true, lastName: true, role: true, avatarColor: true, avatarInitials: true } },
      },
    });
    res.status(201).json({ data: created });
  } catch (e) { next(e); }
});

router.delete('/research/annotations/:id', async (req, res, next) => {
  try {
    const note = await prisma.paperAnnotation.findUnique({ where: { id: req.params.id! } });
    if (!note) throw AppError.notFound();
    if (note.authorId !== req.user!.id && req.user!.role !== Role.ADMIN && req.user!.role !== Role.OWNER) {
      throw AppError.forbidden('لا يمكنك حذف إلا ملاحظاتك الخاصة');
    }
    if (note.authorId !== req.user!.id) await assertPaperInCallerInstitution(note.paperId, req.user!);
    await prisma.paperAnnotation.delete({ where: { id: note.id } });
    res.json({ data: { ok: true } });
  } catch (e) { next(e); }
});

// ════════════════════════════════════════════════════════════════
// Quality oversight (read-only views of institutional health)
// ════════════════════════════════════════════════════════════════

/**
 * r179 (phase-5): the institution a /quality/* view is scoped to.
 * QUALITY/ADMIN callers (the institutional oversight roles) MUST hold
 * a DB-verified context (403 INSTITUTION_CONTEXT_REQUIRED without one
 * — quality surfaces show THEIR OWN institution's data, never the
 * platform-wide mix). The platform OWNER may narrow the view with an
 * explicit ?institution=<slug> (validated to exist and be ACTIVE — 404
 * otherwise); without it the owner keeps the platform-wide view (the
 * owner console's platform stats stay platform-wide by contract).
 * Returns null = platform-wide (OWNER only).
 */
async function resolveQualityInstitution(req: {
  user?: { id: string; role: Role; institutionId: string | null };
  query: unknown;
}): Promise<string | null> {
  const user = req.user!;
  if (user.role === Role.OWNER) {
    const raw = (req.query as Record<string, unknown>).institution;
    const slug = typeof raw === 'string' && raw.trim().length > 0 ? raw.trim() : null;
    if (!slug) return null;
    const institution = await prisma.institution.findUnique({
      where: { slug },
      select: { id: true, status: true },
    });
    if (!institution || institution.status !== 'ACTIVE') {
      throw AppError.notFound('المؤسسة غير موجودة');
    }
    return institution.id;
  }
  const scope = await resolveCallerInstitutionScope(user.id, user.institutionId);
  if (!scope) throw institutionContextRequiredError();
  return scope;
}

/**
 * Attendance alert thresholds: an offering is only judged once it has
 * at least MIN_RECORDS attendance records in the window; an absence
 * rate ≥25% is a warning, ≥40% is critical. Exported for unit tests.
 */
export const ATTENDANCE_ALERT_MIN_RECORDS = 5;
export const ATTENDANCE_ALERT_WARNING_RATE = 0.25;
export const ATTENDANCE_ALERT_CRITICAL_RATE = 0.4;

export function attendanceAlertSeverity(
  absentRate: number,
  totalRecords: number,
): 'warning' | 'critical' | null {
  if (totalRecords < ATTENDANCE_ALERT_MIN_RECORDS) return null;
  if (absentRate >= ATTENDANCE_ALERT_CRITICAL_RATE) return 'critical';
  if (absentRate >= ATTENDANCE_ALERT_WARNING_RATE) return 'warning';
  return null;
}

/**
 * Quality alerts — derived from real signals in the database. No persisted
 * "alert" rows; this endpoint computes a fresh list each call from:
 *   · low attendance over the last 30 days (offering / class level)
 *   · high-plagiarism papers awaiting review
 *   · stale offerings (≥21 days since last upload)
 */
router.get('/quality/alerts', requireCapability('QUALITY_VIEW'), async (req, res, next) => {
  try {
    // r179 (phase-5): the alerts view is institution-scoped (see
    // resolveQualityInstitution).
    const qualityInstitution = await resolveQualityInstitution(req);
    const now = new Date();
    const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
    const twentyOneDaysAgo = new Date(now.getTime() - 21 * 24 * 60 * 60 * 1000);

    type Alert = {
      id: string;
      severity: 'critical' | 'warning' | 'info';
      category: 'attendance' | 'plagiarism' | 'content';
      title: string;
      description: string;
      occurredAt: Date;
    };
    const alerts: Alert[] = [];

    // Low-attendance offerings (last 30d). Aggregated in the database
    // (groupBy) — never hydrate every attendance record of the
    // institution into memory. r179: the window is pinned to the
    // quality institution through session → offering → course.
    const offeringCourse = qualityInstitution
      ? { course: { institutionId: qualityInstitution } }
      : null;
    const [recentSessions, recordGroups, absentGroups] = await Promise.all([
      prisma.attendanceSession.findMany({
        where: {
          date: { gte: thirtyDaysAgo },
          ...(offeringCourse ? { offering: offeringCourse } : {}),
        },
        select: {
          id: true,
          offeringId: true,
          offering: { select: { course: { select: { name: true, code: true } } } },
        },
      }),
      prisma.attendanceRecord.groupBy({
        by: ['sessionId'],
        where: {
          session: {
            date: { gte: thirtyDaysAgo },
            ...(offeringCourse ? { offering: offeringCourse } : {}),
          },
        },
        _count: { _all: true },
      }),
      prisma.attendanceRecord.groupBy({
        by: ['sessionId'],
        where: {
          session: {
            date: { gte: thirtyDaysAgo },
            ...(offeringCourse ? { offering: offeringCourse } : {}),
          },
          status: 'ABSENT',
        },
        _count: { _all: true },
      }),
    ]);
    const recordTotals = new Map(recordGroups.map((g) => [g.sessionId, g._count._all]));
    const absentTotals = new Map(absentGroups.map((g) => [g.sessionId, g._count._all]));
    const byOffering = new Map<string, { courseName: string; courseCode: string; total: number; absent: number }>();
    for (const s of recentSessions) {
      const cur = byOffering.get(s.offeringId) ?? {
        courseName: s.offering.course.name,
        courseCode: s.offering.course.code,
        total: 0, absent: 0,
      };
      cur.total += recordTotals.get(s.id) ?? 0;
      cur.absent += absentTotals.get(s.id) ?? 0;
      byOffering.set(s.offeringId, cur);
    }
    for (const [oid, row] of byOffering) {
      const rate = row.total > 0 ? row.absent / row.total : 0;
      const severity = attendanceAlertSeverity(rate, row.total);
      if (!severity) continue;
      alerts.push({
        id: `att-${oid}`,
        severity,
        category: 'attendance',
        title: `غياب جماعيّ بنسبة ${Math.round(rate * 100)}%`,
        description: `${row.courseName} (${row.courseCode}) — ${row.absent} غياب من ${row.total} جلسة آخر 30 يوماً`,
        occurredAt: now,
      });
    }

    // High-plagiarism research papers — r179: pinned to the quality
    // institution (papers carry institutionId since phase-5).
    const flaggedPapers = await prisma.researchPaper.findMany({
      where: {
        status: { in: ['CHECKS_PASSED', 'CHECKS_FAILED'] },
        plagiarismPct: { gte: 25 },
        ...(qualityInstitution ? { institutionId: qualityInstitution } : {}),
      },
      orderBy: { uploadedAt: 'desc' },
      take: 10,
      select: {
        id: true, title: true, plagiarismPct: true, uploadedAt: true,
        student: { select: { firstName: true, lastName: true } },
      },
    });
    for (const p of flaggedPapers) {
      const pct = Number(p.plagiarismPct?.toString() ?? '0');
      alerts.push({
        id: `plag-${p.id}`,
        severity: pct >= 40 ? 'critical' : 'warning',
        category: 'plagiarism',
        title: `بحث بنسبة انتحال تجريبية ${pct.toFixed(1)}% (محاكاة)`,
        description: `«${p.title}» — ${p.student.firstName} ${p.student.lastName}`,
        occurredAt: p.uploadedAt,
      });
    }

    // Stale offerings — no material uploaded in 21+ days but has at least one
    // (r179: pinned to the quality institution via course chain).
    const stale = await prisma.courseOffering.findMany({
      where: {
        materials: { none: { createdAt: { gte: twentyOneDaysAgo } } },
        ...(qualityInstitution ? { course: { institutionId: qualityInstitution } } : {}),
      },
      select: {
        id: true,
        course: { select: { name: true, code: true } },
        teacher: { select: { firstName: true, lastName: true } },
        _count: { select: { materials: true } },
      },
      // Deterministic order (longest-stale first) — `take` without
      // `orderBy` would return an arbitrary subset.
      orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
      take: 10,
    });
    for (const o of stale) {
      if (o._count.materials === 0) continue;
      alerts.push({
        id: `stale-${o.id}`,
        severity: 'info',
        category: 'content',
        title: `لم تُرفع مواد جديدة منذ 21 يوماً`,
        description: `${o.course.name} (${o.course.code}) — ${o.teacher?.firstName ?? ''} ${o.teacher?.lastName ?? ''}`.trim(),
        occurredAt: now,
      });
    }

    alerts.sort((a, b) => {
      const sev = (s: Alert['severity']) => (s === 'critical' ? 0 : s === 'warning' ? 1 : 2);
      return sev(a.severity) - sev(b.severity) || b.occurredAt.getTime() - a.occurredAt.getTime();
    });

    // Optional keyset paging (additive): without ?cursor the response is the
    // same first-20 list as before. `?cursor=` (empty) starts a walk;
    // `?cursor=<last id>&limit=N` continues it, and `meta.nextCursor` names
    // the next page (null at the end).
    const alertsQuery = z
      .object({
        cursor: z.string().trim().max(64).optional(),
        limit: z.coerce.number().int().positive().max(100).default(20),
      })
      .parse(req.query);
    const windowed = alertsQuery.cursor === undefined
      ? null
      : idWindow(alerts, { cursor: alertsQuery.cursor, limit: alertsQuery.limit });
    res.json({
      data: {
        alerts: windowed ? windowed.rows : alerts.slice(0, 20),
        counts: {
          critical: alerts.filter((a) => a.severity === 'critical').length,
          warning: alerts.filter((a) => a.severity === 'warning').length,
          info: alerts.filter((a) => a.severity === 'info').length,
          total: alerts.length,
        },
      },
      ...(windowed ? { meta: { limit: alertsQuery.limit, total: alerts.length, nextCursor: windowed.nextCursor } } : {}),
    });
  } catch (e) { next(e); }
});

function institutionFilter(institutionId: string | null | undefined): Prisma.Sql {
  return institutionId ? Prisma.sql`c."institutionId" = ${institutionId}` : Prisma.sql`TRUE`;
}

/** The status counts with the unrecorded absences added to ABSENT. */
function withAbsences(
  groups: readonly { status: string; _count: { _all: number } }[],
  unrecorded: number,
): { status: string; _count: { _all: number } }[] {
  if (unrecorded === 0) return [...groups];
  const marked = groups.find((g) => g.status === 'ABSENT')?._count._all ?? 0;
  return [
    ...groups.filter((g) => g.status !== 'ABSENT'),
    { status: 'ABSENT', _count: { _all: marked + unrecorded } },
  ];
}

/**
 * Attendance rates for the quality overview, from the groupBy counts.
 * `total` is the count of attendance marks, unrecorded absences included
 * (the caller adds them). The previous `|| 1` div-guard was
 * shipped in the payload too, so a fresh institution reported
 * «معدل الحضور 0٪ · سجل واحد» with zero records. The guard now lives
 * only inside the division (rates read 0 when there are no records).
 * Pure + exported for DB-free tests (tests/modules/quality-overview-logic.test.ts).
 */
export function attendanceRates(groups: readonly { status: string; _count: { _all: number } }[]): {
  presentRate: number;
  lateRate: number;
  absentRate: number;
  total: number;
} {
  const total = groups.reduce((s, x) => s + x._count._all, 0);
  const denom = total || 1;
  const rate = (status: string) => ((groups.find((g) => g.status === status)?._count._all ?? 0) / denom) * 100;
  return { presentRate: rate('PRESENT'), lateRate: rate('LATE'), absentRate: rate('ABSENT'), total };
}

/**
 * The 7-day weekly-active curve (oldest → newest) + its honesty flag.
 * Two estimation paths exist: zero-sample days draw the deterministic
 * pseudo-curve, and sampled days are SCALED UP against the student
 * population when samples are thin (factor > 1). The previous code
 * flagged only the pseudo-curve, so a 3-sample day scaled to ~100
 * rendered as measured. `weeklyActiveEstimated` is now true when
 * EITHER path estimated any day. Math is byte-identical to the inline
 * version it replaces. Pure + exported for DB-free tests.
 */
export function buildWeeklyActiveCurve(
  sampleByDay: ReadonlyMap<string, number>,
  totalStudents: number,
  today: Date,
): { weeklyActive: number[]; weeklyActiveEstimated: boolean } {
  const weeklyActive: number[] = [];
  let estimated = false;
  const totalSamples = [...sampleByDay.values()].reduce((s, n) => s + n, 0);
  const scaleFactor = Math.max(1, Math.floor(totalStudents / Math.max(1, totalSamples)));
  for (let i = 6; i >= 0; i--) {
    const dayStart = new Date(today.getTime() - i * 24 * 60 * 60 * 1000);
    const key = dayStart.toISOString().slice(0, 10);
    const sample = sampleByDay.get(key) ?? 0;
    if (sample > 0) {
      if (scaleFactor > 1) estimated = true;
      weeklyActive.push(Math.min(totalStudents, Math.round(sample * scaleFactor)));
    } else {
      estimated = true;
      weeklyActive.push(Math.max(0, Math.min(totalStudents, Math.round(totalStudents * (0.45 + 0.4 * Math.sin((6 - i) * 0.9))))));
    }
  }
  return { weeklyActive, weeklyActiveEstimated: estimated };
}

router.get('/quality/overview', requireCapability('QUALITY_VIEW'), async (req, res, next) => {
  try {
    // r179 (phase-5): the overview is institution-scoped (see
    // resolveQualityInstitution) — every aggregate is pinned to it.
    const qualityInstitution = await resolveQualityInstitution(req);
    const institutionMembership = qualityInstitution
      ? { some: { institutionId: qualityInstitution, isActive: true } }
      : null;
    const [users, courses, offerings, attendance, papers, lectures] = await Promise.all([
      prisma.user.groupBy({
        by: ['role'],
        ...(institutionMembership ? { where: { memberships: institutionMembership } } : {}),
        _count: { _all: true },
      }),
      prisma.course.count({
        ...(qualityInstitution ? { where: { institutionId: qualityInstitution } } : {}),
      }),
      prisma.courseOffering.count({
        ...(qualityInstitution
          ? { where: { course: { institutionId: qualityInstitution } } }
          : {}),
      }),
      prisma.attendanceRecord.groupBy({
        by: ['status'],
        ...(qualityInstitution
          ? {
              where: {
                session: { offering: { course: { institutionId: qualityInstitution } } },
              },
            }
          : {}),
        _count: { _all: true },
      }),
      prisma.researchPaper.groupBy({
        by: ['status'],
        ...(qualityInstitution ? { where: { institutionId: qualityInstitution } } : {}),
        _count: { _all: true },
      }),
      prisma.lecture.count({
        ...(qualityInstitution
          ? { where: { offering: { course: { institutionId: qualityInstitution } } } }
          : {}),
      }),
    ]);
    const unrecorded = totalAbsences(await unrecordedAbsences(prisma, institutionFilter(qualityInstitution)));
    res.json({
      data: {
        users: Object.fromEntries(users.map((u) => [u.role, u._count._all])),
        courses,
        offerings,
        lectures,
        attendance: Object.fromEntries(withAbsences(attendance, unrecorded).map((a) => [a.status, a._count._all])),
        papers: Object.fromEntries(papers.map((p) => [p.status, p._count._all])),
      },
    });
  } catch (e) { next(e); }
});

/**
 * GET /quality/courses query envelope (audit 5-A8 §5 row 11, minimal
 * backend ask #2): `metric` selects the drill-down the quality dashboard
 * lands on — attendance («معدل الحضور») or lecture-completion («إكمال
 * المحاضرات»). Absent (or any other value rejected here) → the endpoint's
 * historical unfiltered shape. r183-B5 (A8 wave-A P2-2 recurrence):
 * `q` is the server-side search term on the course name/code — the
 * admin-courses `q` contract (paginationSchema's trim/max(120) shape),
 * so the silent take:50 cap becomes a searchable, honestly-counted
 * roster. Exported for unit tests.
 */
export const qualityCoursesQuerySchema = z
  .object({
    metric: z.enum(['attendance', 'completion']).optional(),
    q: z.string().trim().max(120).optional(),
  })
  .strict();

/**
 * GET /quality/professors query envelope (r183-B5): `q` searches the
 * teacher roster server-side on first/last name — the same contract
 * /quality/courses grew above. Strict (no param reached this route
 * before — the only consumer, useProfessors, calls it bare). Exported
 * for unit tests.
 */
export const qualityProfessorsQuerySchema = z
  .object({
    q: z.string().trim().max(120).optional(),
  })
  .strict();

/**
 * The /quality/courses roster WHERE (r183-B5): institution scope AND
 * the optional `q` search (course name/code, case-insensitive contains
 * — the admin-courses search grammar). Pure + exported for unit tests
 * so the search filter is pinned DB-free, mirroring how
 * visibility-logic.test.ts pins offeringVisibilityFilter.
 */
export function qualityOfferingsWhere(
  institutionId: string | null,
  q?: string,
): Prisma.CourseOfferingWhereInput {
  const trimmed = q?.trim();
  return {
    ...(institutionId || trimmed
      ? {
          course: {
            ...(institutionId ? { institutionId } : {}),
            ...(trimmed
              ? {
                  OR: [
                    { name: { contains: trimmed, mode: 'insensitive' as const } },
                    { code: { contains: trimmed, mode: 'insensitive' as const } },
                  ],
                }
              : {}),
          },
        }
      : {}),
  };
}

/**
 * The /quality/professors roster WHERE (r183-B5): TEACHER role + the
 * institution scope + the optional `q` search on first/last name
 * (case-insensitive contains). Pure + exported for unit tests.
 */
export function qualityProfessorsWhere(
  institutionId: string | null,
  q?: string,
): Prisma.UserWhereInput {
  const trimmed = q?.trim();
  return {
    role: Role.TEACHER,
    ...(institutionId
      ? { memberships: { some: { institutionId, isActive: true } } }
      : {}),
    ...(trimmed
      ? {
          OR: [
            { firstName: { contains: trimmed, mode: 'insensitive' as const } },
            { lastName: { contains: trimmed, mode: 'insensitive' as const } },
          ],
        }
      : {}),
  };
}

/** Per-offering metric attached when a `metric` drill-down is requested.
 * null = no countable data for that offering (rendered «—», never a
 * fabricated 0/100). */
export interface QualityCourseMetric {
  attendanceRate?: number | null;
  completionRate?: number | null;
}

/**
 * Roll up per-(session,status) attendance counts into per-offering
 * attendance rates — the CANONICAL formula (lib/risk.ts
 * attendancePctFromStatusCounts: round(100·(PRESENT+0.5·LATE)/
 * (PRESENT+LATE+ABSENT)), EXCUSED excluded, null when nothing countable).
 * `sessions` maps each session to its offering; counts for sessions
 * outside that map (other offerings) are ignored. Pure + exported for
 * unit tests.
 */
export function attendanceRateByOffering(
  sessions: ReadonlyArray<{ id: string; offeringId: string }>,
  statusCounts: ReadonlyArray<{ sessionId: string; status: AttendanceStatus; count: number }>,
): Map<string, number | null> {
  const offeringBySession = new Map(sessions.map((s) => [s.id, s.offeringId]));
  // ACCUMULATE counts per (offering, status) first — the canonical
  // formula expects ONE count per status, so separate rows for the same
  // status (several sessions of the same offering) must be summed, not
  // overwrite each other.
  const countsByOffering = new Map<string, Map<AttendanceStatus, number>>();
  for (const { sessionId, status, count } of statusCounts) {
    const offeringId = offeringBySession.get(sessionId);
    if (!offeringId) continue;
    const byStatus = countsByOffering.get(offeringId) ?? new Map<AttendanceStatus, number>();
    byStatus.set(status, (byStatus.get(status) ?? 0) + count);
    countsByOffering.set(offeringId, byStatus);
  }
  const rateByOffering = new Map<string, number | null>();
  for (const [offeringId, byStatus] of countsByOffering) {
    rateByOffering.set(
      offeringId,
      attendancePctFromStatusCounts([...byStatus].map(([status, count]) => ({ status, count }))),
    );
  }
  return rateByOffering;
}

/**
 * Roll up per-lecture watch sums into per-offering completion rates —
 * the same watch-time ratio /quality/engagement reports platform-wide
 * (round(100·Σwatched/Σtotal)), null when an offering has no watchable
 * time at all. `lectures` maps each lecture to its offering; sums for
 * lectures outside that map are ignored. Pure + exported for unit tests.
 */
export function completionRateByOffering(
  lectures: ReadonlyArray<{ id: string; offeringId: string }>,
  watchSums: ReadonlyArray<{ lectureId: string; watchedSec: number; totalSec: number }>,
): Map<string, number | null> {
  const offeringByLecture = new Map(lectures.map((l) => [l.id, l.offeringId]));
  const sumsByOffering = new Map<string, { watched: number; total: number }>();
  for (const { lectureId, watchedSec, totalSec } of watchSums) {
    const offeringId = offeringByLecture.get(lectureId);
    if (!offeringId) continue;
    const sums = sumsByOffering.get(offeringId) ?? { watched: 0, total: 0 };
    sums.watched += watchedSec;
    sums.total += totalSec;
    sumsByOffering.set(offeringId, sums);
  }
  const rateByOffering = new Map<string, number | null>();
  for (const [offeringId, sums] of sumsByOffering) {
    rateByOffering.set(offeringId, sums.total > 0 ? Math.round((sums.watched / sums.total) * 100) : null);
  }
  return rateByOffering;
}


router.get(
  '/quality/courses',
  requireCapability('QUALITY_VIEW'),
  validate(qualityCoursesQuerySchema, 'query'),
  async (req, res, next) => {
    try {
      const { metric, q } = req.query as unknown as {
        metric?: 'attendance' | 'completion';
        q?: string;
      };
      // r179 (phase-5): the courses drill-down is institution-scoped
      // (see resolveQualityInstitution).
      const qualityInstitution = await resolveQualityInstitution(req);
      // r183-B5: the shared WHERE — institution scope + the optional
      // `q` search (course name/code). `total` counts BEFORE take:50
      // so the envelope's meta keeps the cap honest (the FE shows the
      // real roster size, never data.length silently truncated).
      const where = qualityOfferingsWhere(qualityInstitution, q);
      const [offerings, total] = await Promise.all([
        prisma.courseOffering.findMany({
          where,
          include: {
            course: { select: { id: true, name: true, code: true, themeColor: true } },
            teacher: { select: { id: true, firstName: true, lastName: true } },
            _count: { select: { enrollments: true, lectures: true, materials: true, assignments: true } },
          },
          // Deterministic order — `take` without `orderBy` returns an
          // arbitrary subset (newest offerings are the relevant ones here).
          orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
          take: 50,
        }),
        prisma.courseOffering.count({ where }),
      ]);
      if (metric === undefined) {
        // No drill-down → the endpoint's historical shape + meta.
        res.json({ data: offerings, meta: { total } });
        return;
      }
      const offeringIds = offerings.map((o) => o.id);
      // DB-side aggregation bounded to the listed offerings (groupBy, no
      // row hydration) — same style as /quality/engagement.
      if (metric === 'attendance') {
        const [sessions, statusCounts, unrecorded] = await Promise.all([
          offeringIds.length
            ? prisma.attendanceSession.findMany({
                where: { offeringId: { in: offeringIds } },
                select: { id: true, offeringId: true },
              })
            : [],
          offeringIds.length
            ? prisma.attendanceRecord.groupBy({
                by: ['sessionId', 'status'],
                where: { session: { offeringId: { in: offeringIds } } },
                _count: { status: true },
              })
            : [],
          offeringIds.length
            ? unrecordedAbsences(prisma, Prisma.sql`s."offeringId" IN (${Prisma.join(offeringIds)})`)
            : [],
        ]);
        const rates = attendanceRateByOffering(sessions, [
          ...statusCounts.map((g) => ({ sessionId: g.sessionId, status: g.status, count: g._count.status })),
          ...unrecorded.map((u) => ({ sessionId: u.sessionId, status: AttendanceStatus.ABSENT, count: u.count })),
        ]);
        const data = offerings
          .map((o) => ({ ...o, metrics: { attendanceRate: rates.get(o.id) ?? null } as QualityCourseMetric }))
          .sort((a, b) => worstFirstMetricSort(a.metrics.attendanceRate ?? null, b.metrics.attendanceRate ?? null));
        res.json({ data, meta: { total } });
        return;
      }
      // metric === 'completion'
      const [lectures, watchSums] = await Promise.all([
        offeringIds.length
          ? prisma.lecture.findMany({
              where: { offeringId: { in: offeringIds } },
              select: { id: true, offeringId: true },
            })
          : [],
        offeringIds.length
          ? prisma.watchEvent.groupBy({
              by: ['lectureId'],
              // r155a (audit finding 4): staff preview WatchEvents are
              // excluded from the quality completion KPI — the write path
              // records them (teachers previewing their own lectures is
              // legitimate), but a teacher watching their own lecture is
              // not student engagement.
              where: {
                lecture: { offeringId: { in: offeringIds } },
                student: { role: Role.STUDENT },
              },
              _sum: { watchedSec: true, totalSec: true },
            })
          : [],
      ]);
      const rates = completionRateByOffering(
        lectures,
        watchSums.map((g) => ({
          lectureId: g.lectureId,
          watchedSec: g._sum.watchedSec ?? 0,
          totalSec: g._sum.totalSec ?? 0,
        })),
      );
      const data = offerings
        .map((o) => ({ ...o, metrics: { completionRate: rates.get(o.id) ?? null } as QualityCourseMetric }))
        .sort((a, b) => worstFirstMetricSort(a.metrics.completionRate ?? null, b.metrics.completionRate ?? null));
      res.json({ data, meta: { total } });
    } catch (e) { next(e); }
  },
);


router.get(
  '/quality/professors',
  requireCapability('QUALITY_VIEW'),
  validate(qualityProfessorsQuerySchema, 'query'),
  async (req, res, next) => {
    try {
      const { q } = req.query as unknown as { q?: string };
      // r179 (phase-5): the professors view is institution-scoped — each
      // teacher's profile and taught offerings resolve within the
      // quality institution (see resolveQualityInstitution); the legacy
      // oldest-profile fallback is gone.
      const qualityInstitution = await resolveQualityInstitution(req);
      // r183-B5: the shared WHERE (role + institution scope + the
      // optional `q` name search); `total` counts BEFORE take:100 so
      // the envelope's meta keeps the cap honest (the same contract
      // /quality/courses grew this round).
      const where = qualityProfessorsWhere(qualityInstitution, q);
      const [teachers, total] = await withRetry(() => Promise.all([
        prisma.user.findMany({
          where,
          select: {
            id: true,
            firstName: true,
            lastName: true,
            avatarInitials: true,
            avatarColor: true,
            teacherProfiles: {
              where: qualityInstitution
                ? { membership: { institutionId: qualityInstitution } }
                : { membership: { isActive: true, institution: { status: 'ACTIVE' } } },
              take: 1,
              orderBy: { createdAt: 'asc' },
              include: { department: { include: { faculty: { select: { name: true } } } } },
            },
            taughtOfferings: {
              where: qualityInstitution
                ? { course: { institutionId: qualityInstitution } }
                : undefined,
              include: {
                _count: {
                  select: {
                    materials: true, assignments: true, lectures: true, attendance: true, enrollments: true,
                  },
                },
              },
            },
          },
          // Deterministic order — `take` without `orderBy` returns an
          // arbitrary subset, and the estimated metrics below must not be
          // reassigned when row order shifts.
          orderBy: [{ lastName: 'asc' }, { firstName: 'asc' }, { id: 'asc' }],
          take: 100,
        }),
        prisma.user.count({ where }),
      ]));

    // Compute per-teacher aggregate metrics. Where real signals are sparse,
    // we fall back to deterministic seed-based values so the UI is meaningful —
    // flagged with `estimated: true` so consumers can label them as such.
    const data = teachers.map((t) => {
      const teacherProfile = t.teacherProfiles[0] ?? null;
      const off = t.taughtOfferings;
      const totals = off.reduce(
        (acc, o) => ({
          enrollments: acc.enrollments + o._count.enrollments,
          materials: acc.materials + o._count.materials,
          lectures: acc.lectures + o._count.lectures,
          assignments: acc.assignments + o._count.assignments,
          attendance: acc.attendance + o._count.attendance,
        }),
        { enrollments: 0, materials: 0, lectures: 0, assignments: 0, attendance: 0 },
      );
      // Deterministic but plausible mock satisfaction & response time per
      // teacher, seeded from the teacher's stable id (never the row
      // index — a row-order shift must not reassign estimated metrics).
      const seed = stableSeed(t.id);
      const satisfaction = 3.5 + (seed % 14) / 10; // 3.5 - 4.8
      const responseHours = 2 + (seed % 23); // 2 - 24
      // Compliance score = simple weighted mix of materials + lectures + attendance.
      const compliance = Math.min(
        100,
        totals.materials * 6 + totals.lectures * 12 + totals.attendance * 4 + (totals.assignments ? 8 : 0),
      );
      return {
        id: t.id,
        firstName: t.firstName,
        lastName: t.lastName,
        avatarInitials: t.avatarInitials,
        avatarColor: t.avatarColor,
        rank: teacherProfile?.rank ?? 'LECTURER',
        specialty: teacherProfile?.specialty ?? '—',
        faculty: teacherProfile?.department?.faculty?.name ?? '—',
        department: teacherProfile?.department?.name ?? '—',
        offerings: off.length,
        totals,
        satisfaction: Number(satisfaction.toFixed(1)),
        satisfactionEstimated: true, // not measured — deterministic placeholder
        responseHours,
        responseHoursEstimated: true, // not measured — deterministic placeholder
        compliance,
      };
    });
    res.json({ data, meta: { total } });
  } catch (e) { next(e); }
});

router.get('/quality/engagement', requireCapability('QUALITY_VIEW'), async (req, res, next) => {
  try {
    // r179 (phase-5): the engagement view is institution-scoped (see
    // resolveQualityInstitution) — every aggregate is pinned to it.
    const qualityInstitution = await resolveQualityInstitution(req);
    // SQL aggregation: sums/counts computed in the database instead of
    // loading the whole WatchEvent table into memory.
    // r155a (audit finding 4): every WatchEvent aggregate below filters
    // student-role rows — teachers previewing their own lectures
    // (WatchEvent rows are recorded for any authenticated viewer) were
    // polluting the engagement KPIs. The write path is unchanged; only
    // the quality aggregates narrow to actual students.
    // r179: the student filter gains the institution membership chain
    // (r176d/F-01 style) so the KPIs count the quality institution's
    // students only.
/* r176d (F-01): the weekly-active day buckets as ONE SQL aggregation —
 * to_char renders the stored UTC value (the same day-key convention the
 * JS fold used: toISOString().slice(0, 10)), COUNT(DISTINCT studentId)
 * is the per-day uniqueness, scoped to STUDENT-role watch events exactly
 * like the hydrated query it replaces. Returns [] on an empty window
 * (the JS fold then takes the flagged fallback path, as before). */
async function weeklyActiveDailyBuckets(institutionId: string | null): Promise<Array<{ date: string; students: number }>> {
  const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
  return prisma.$queryRaw<Array<{ date: string; students: number }>>`
    SELECT to_char("lastSeenAt", 'YYYY-MM-DD') AS "date",
           COUNT(DISTINCT "studentId")::int AS "students"
    FROM "WatchEvent"
    INNER JOIN "User" ON "User"."id" = "WatchEvent"."studentId"
    ${institutionId ? Prisma.sql`INNER JOIN "Membership" ON "Membership"."userId" = "WatchEvent"."studentId"
        AND "Membership"."institutionId" = ${institutionId}
        AND "Membership"."isActive" = true` : Prisma.empty}
    WHERE "lastSeenAt" >= ${sevenDaysAgo} AND "User"."role" = 'STUDENT'
    GROUP BY 1`;
}

    const studentWatchEvents = qualityInstitution
      ? { student: { role: Role.STUDENT, memberships: { some: { institutionId: qualityInstitution, isActive: true } } } }
      : { student: { role: Role.STUDENT } };
    const [attendance, watchTotals, completedLectures, lectures, enrollments, totalStudents, papersByStatus, weeklyActiveDaily] = await withRetry(() => Promise.all([
      prisma.attendanceRecord.groupBy({
        by: ['status'],
        ...(qualityInstitution
          ? {
              where: {
                session: { offering: { course: { institutionId: qualityInstitution } } },
              },
            }
          : {}),
        _count: { _all: true },
      }),
      prisma.watchEvent.aggregate({ where: studentWatchEvents, _sum: { watchedSec: true, totalSec: true }, _count: { _all: true } }),
      prisma.watchEvent.count({ where: { completed: true, ...studentWatchEvents } }),
      prisma.lecture.count({
        ...(qualityInstitution
          ? { where: { offering: { course: { institutionId: qualityInstitution } } } }
          : {}),
      }),
      prisma.enrollment.count({
        ...(qualityInstitution
          ? { where: { offering: { course: { institutionId: qualityInstitution } } } }
          : {}),
      }),
      prisma.user.count({
        where: {
          role: Role.STUDENT,
          ...(qualityInstitution
            ? { memberships: { some: { institutionId: qualityInstitution, isActive: true } } }
            : {}),
        },
      }),
      prisma.researchPaper.groupBy({
        by: ['status'],
        ...(qualityInstitution ? { where: { institutionId: qualityInstitution } } : {}),
        _count: { _all: true },
      }),
      // Distinct students per day for the weekly-active curve (r176d/F-01:
      // one SQL day-bucket aggregation — the same date-trunc shape
      // /owner/login-analytics uses — instead of hydrating every student
      // WatchEvent of the window into JS to fold it; a time window is not
      // a row bound). r179: institution-pinned for institutional callers.
      weeklyActiveDailyBuckets(qualityInstitution),
    ]));

    const unrecorded = totalAbsences(await unrecordedAbsences(prisma, institutionFilter(qualityInstitution)));
    const { presentRate, lateRate, absentRate, total: attendanceTotal } =
      attendanceRates(withAbsences(attendance, unrecorded));

    const totalWatched = watchTotals._sum.watchedSec ?? 0;
    const totalDuration = watchTotals._sum.totalSec ?? 0;
    // Share of total video length actually watched across all watch
    // events (a watch-time ratio — the number of fully completed
    // lectures is reported separately as completedLectures).
    const watchTimeMeasured = totalDuration > 0;
    const completionRate = watchTimeMeasured ? (totalWatched / totalDuration) * 100 : 0;

    // Weekly active: unique students per day for the last 7 days, from the
    // SQL day-buckets (r176d). Falls back to a deterministic pseudo-curve
    // when there's not enough data — flagged via weeklyActiveEstimated so
    // consumers can label the curve.
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const sampleByDay = new Map<string, number>(weeklyActiveDaily.map((r) => [r.date, r.students]));
    const { weeklyActive, weeklyActiveEstimated } = buildWeeklyActiveCurve(sampleByDay, totalStudents, today);

    res.json({
      data: {
        attendance: { presentRate, lateRate, absentRate, total: attendanceTotal },
        videos: {
          totalLectures: lectures,
          totalEvents: watchTotals._count._all,
          completionRate,
          watchTimeMeasured,
          completedLectures,
        },
        enrollments,
        totalStudents,
        papersByStatus: Object.fromEntries(papersByStatus.map((p) => [p.status, p._count._all])),
        weeklyActive,
        weeklyActiveEstimated, // true when any day was pseudo-curved OR scaled up from thin samples
      },
    });
  } catch (e) { next(e); }
});

router.get('/quality/curriculum', requireCapability('QUALITY_VIEW'), async (req, res, next) => {
  try {
    // r179 (phase-5): the curriculum tree is institution-scoped — a
    // QUALITY/ADMIN caller sees THEIR institution's faculties only
    // (Faculty.institutionId); the OWNER view stays platform-wide (see
    // resolveQualityInstitution).
    const qualityInstitution = await resolveQualityInstitution(req);
    // Deep include is bounded: take-limits on courses (25/dept) and
    // offerings (10/course) so the payload can't explode on large faculties.
    const faculties = await withRetry(() => prisma.faculty.findMany({
      where: qualityInstitution ? { institutionId: qualityInstitution } : {},
      // Without an order Postgres may return the tree differently between reads.
      orderBy: [{ name: 'asc' }, { city: 'asc' }, { id: 'asc' }],
      include: {
        departments: {
          orderBy: [{ name: 'asc' }, { id: 'asc' }],
          include: {
            // Count the full relation without hydrating beyond the bounded slice.
            _count: { select: { courses: true } },
            courses: {
              take: 25,
              orderBy: { code: 'asc' },
              include: {
                offerings: {
                  take: 10,
                  orderBy: { createdAt: 'desc' },
                  include: {
                    _count: {
                      select: { lectures: true, materials: true, assignments: true, enrollments: true },
                    },
                  },
                },
                _count: { select: { offerings: true, concepts: true } },
              },
            },
          },
        },
      },
    }));
    res.json({ data: faculties });
  } catch (e) { next(e); }
});

export default router;
