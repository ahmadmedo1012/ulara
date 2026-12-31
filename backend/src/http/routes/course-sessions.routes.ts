/** Dated sessions of a course run, mounted at /offerings ahead of the offerings router. */
import { Router } from 'express';
import { AttendanceStatus, Role } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '../../db.js';
import { authMiddleware } from '../middleware/auth.js';
import { requireRole } from '../middleware/requireRole.js';
import { validate } from '../validate.js';
import { assertOfferingAccess } from '../../lib/permissions.js';
import { AppError } from '../../lib/errors.js';
import { mayTeachIn } from '../../lib/eligibility.js';
import { getGovernanceScope } from '../../lib/governance.js';
import { isPrismaWriteConflictOrDeadlock } from '../../lib/prisma-errors.js';
import { isSanctionedMediaUrl } from '../../lib/sanctioned-url.js';
import {
  assertOfferingInCallerInstitution,
  institutionContextRequiredError,
  resolveCallerInstitutionScope,
} from '../../lib/profile-scoping.js';
import { sessionCancelledPayload } from '../../modules/notifications/core.js';
import { fanOutPush } from '../../modules/notifications/push.js';

const instant = z.string().datetime({ offset: true }).transform((s) => new Date(s));
const MAX_SESSION_MS = 24 * 60 * 60 * 1000;

export const sessionCreateSchema = z
  .object({
    startsAt: instant,
    endsAt: instant,
    trainerId: z.string().cuid().optional(),
    facilityId: z.string().cuid().optional(),
    room: z.string().trim().min(1).max(200).optional(),
    link: z
      .string()
      .trim()
      .max(500)
      .refine((s) => s.startsWith('https://') && isSanctionedMediaUrl(s), { message: 'link must start with https://' })
      .optional(),
    topic: z.string().trim().min(1).max(200).optional(),
  })
  .strict();

/** A trainer booked for one of the run's live sessions may read its timetable. */
async function isSubstituteTrainer(
  offeringId: string,
  user: { id: string; role: Role; institutionId: string | null },
): Promise<boolean> {
  if (user.role !== Role.TEACHER) return false;
  const institutionId = await resolveCallerInstitutionScope(user.id, user.institutionId);
  if (!institutionId) return false;
  const booked = await prisma.courseSession.findFirst({
    where: { offeringId, institutionId, trainerId: user.id, cancelledAt: null },
    select: { id: true },
  });
  return booked !== null;
}

/** The run, if this staff member may change its sessions: same rules as editing the run. */
export async function editableOffering(offeringId: string, user: { id: string; role: Role; institutionId: string | null }) {
  const callerInstitution =
    user.role === Role.OWNER ? null : await resolveCallerInstitutionScope(user.id, user.institutionId);
  if (user.role !== Role.OWNER && !callerInstitution) throw institutionContextRequiredError();
  const offering = await prisma.courseOffering.findUnique({
    where: { id: offeringId },
    select: {
      id: true,
      teacherId: true,
      course: { select: { institutionId: true, department: { select: { facultyId: true } } } },
    },
  });
  if (!offering) throw AppError.notFound('المقرّر المطلوب غير موجود');
  if (callerInstitution) {
    if (offering.course.institutionId !== callerInstitution) {
      throw AppError.forbidden('هذا المقرر ينتمي إلى مؤسسة أخرى');
    }
    const scopeFacultyId = await getGovernanceScope(user.id);
    if (scopeFacultyId && offering.course.department?.facultyId !== scopeFacultyId) {
      throw AppError.forbidden('هذا المقرر خارج نطاق كليتك');
    }
  }
  return offering;
}

const router = Router();

router.get('/:id/sessions', authMiddleware, async (req, res, next) => {
  try {
    const offeringId = (req.params as { id: string }).id;
    if (!(await isSubstituteTrainer(offeringId, req.user!))) {
      await assertOfferingAccess(offeringId, req.user!.id, req.user!.role);
      await assertOfferingInCallerInstitution(offeringId, req.user!, 'read');
    }
    // ponytail: a run's sessions fit one page; add a cursor past 500.
    const data = await prisma.courseSession.findMany({
      where: { offeringId },
      orderBy: [{ startsAt: 'asc' }, { id: 'asc' }],
      take: 500,
      select: {
        id: true,
        startsAt: true,
        endsAt: true,
        room: true,
        link: true,
        topic: true,
        cancelledAt: true,
        trainer: { select: { id: true, firstName: true, lastName: true } },
        facility: { select: { id: true, nameAr: true } },
      },
    });
    res.json({ data });
  } catch (e) {
    next(e);
  }
});

router.post('/:id/sessions', authMiddleware, requireRole(Role.ADMIN, Role.OWNER), validate(sessionCreateSchema), async (req, res, next) => {
  try {
    const body = req.body as z.infer<typeof sessionCreateSchema>;
    const offering = await editableOffering((req.params as { id: string }).id, req.user!);
    const length = body.endsAt.getTime() - body.startsAt.getTime();
    if (length <= 0 || length > MAX_SESSION_MS) {
      throw AppError.badRequest('نهاية الجلسة يجب أن تكون بعد بدايتها، وخلال 24 ساعة منها');
    }
    const institutionId = offering.course.institutionId;
    const trainerId = body.trainerId ?? offering.teacherId;
    const trainer = await prisma.membership.findFirst({
      where: { userId: trainerId, institutionId, isActive: true },
      select: { role: true, user: { select: { role: true } } },
    });
    if (!trainer || !mayTeachIn(trainer.user.role, institutionId, trainer.role)) {
      throw AppError.badRequest('المدرّب المحدد ليس من هيئة التدريس في هذه المؤسسة');
    }
    const session = await prisma.$transaction(async (tx) => {
      // Read the run under a lock: a cancel or a date change in flight finishes first.
      await tx.$queryRaw`SELECT 1 FROM "CourseOffering" WHERE id = ${offering.id} FOR SHARE`;
      const run = await tx.courseOffering.findUniqueOrThrow({
        where: { id: offering.id },
        select: { runStatus: true, startsAt: true, endsAt: true },
      });
      if (run.runStatus === 'CANCELLED') throw AppError.conflict('أُلغيت هذه الدورة');
      if ((run.startsAt && body.startsAt < run.startsAt) || (run.endsAt && body.endsAt > run.endsAt)) {
        throw AppError.badRequest('موعد الجلسة خارج تاريخ بداية ونهاية الدورة');
      }
      if (body.facilityId) {
        // The same lock a reservation takes, so neither can slip past the other.
        await tx.$queryRaw`SELECT 1 FROM "Facility" WHERE id = ${body.facilityId} FOR UPDATE`;
        const facility = await tx.facility.findUnique({
          where: { id: body.facilityId },
          select: { institutionId: true, status: true },
        });
        if (!facility || facility.institutionId !== institutionId) {
          throw AppError.notFound('المنشأة المحددة غير موجودة في مؤسستك');
        }
        if (facility.status !== 'ACTIVE') throw AppError.conflict('المنشأة المحددة غير متاحة حاليًا');
        const reserved = await tx.facilityReservation.findFirst({
          where: {
            facilityId: body.facilityId,
            status: { in: ['REQUESTED', 'APPROVED'] }, // what the reservation exclusion constraint calls live
            startsAt: { lt: body.endsAt },
            endsAt: { gt: body.startsAt },
          },
          select: { id: true },
        });
        if (reserved) throw AppError.conflict('المنشأة محجوزة في هذا الوقت');
      }
      const created = await tx.courseSession.create({
        data: { ...body, trainerId, institutionId, offeringId: offering.id },
      });
      await tx.auditLog.create({
        data: {
          userId: req.user!.id,
          institutionId,
          action: 'COURSE_SESSION_CREATED',
          resourceType: 'CourseSession',
          resourceId: created.id,
          metadata: { offeringId: offering.id },
        },
      });
      return created;
    });
    res.status(201).json({ data: session });
  } catch (e) {
    const message = (e as { message?: unknown })?.message;
    if (typeof message === 'string' && message.includes('CourseSession_trainer_no_overlap')) {
      return next(AppError.conflict('للمدرّب جلسة أخرى في هذا الوقت'));
    }
    if (typeof message === 'string' && message.includes('CourseSession_facility_no_overlap')) {
      return next(AppError.conflict('المنشأة مشغولة بجلسة أخرى في هذا الوقت'));
    }
    // Two racing inserts can deadlock on the exclusion check instead.
    if (isPrismaWriteConflictOrDeadlock(e)) return next(AppError.conflict('تعارض في المواعيد — أعد المحاولة'));
    next(e);
  }
});

/** Cancel, never delete: attendance may already point at the session. */
router.post('/:id/sessions/:sessionId/cancel', authMiddleware, requireRole(Role.ADMIN, Role.OWNER), async (req, res, next) => {
  try {
    const { id, sessionId } = req.params as { id: string; sessionId: string };
    const offering = await editableOffering(id, req.user!);
    const notice = await prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT 1 FROM "CourseSession" WHERE id = ${sessionId} FOR UPDATE`;
      // A held session with a roll call is history, not a booking to free.
      const taken = await tx.attendanceSession.findFirst({
        where: { courseSessionId: sessionId, offeringId: offering.id },
        select: { id: true },
      });
      if (taken) throw AppError.conflict('سُجّل حضور هذه الجلسة، فلا يمكن إلغاؤها');
      const { count } = await tx.courseSession.updateMany({
        where: { id: sessionId, offeringId: offering.id, cancelledAt: null },
        data: { cancelledAt: new Date() },
      });
      if (count === 0) throw AppError.notFound('لا توجد جلسة قائمة بهذا المعرّف');
      await tx.auditLog.create({
        data: {
          userId: req.user!.id,
          institutionId: offering.course.institutionId,
          action: 'COURSE_SESSION_CANCELLED',
          resourceType: 'CourseSession',
          resourceId: sessionId,
          metadata: { offeringId: offering.id },
        },
      });
      // Trainees and the trainer are told about a meeting still ahead of them, not one already past.
      const session = await tx.courseSession.findUniqueOrThrow({
        where: { id: sessionId },
        select: { startsAt: true, trainerId: true, offering: { select: { course: { select: { name: true } } } } },
      });
      if (session.startsAt <= new Date()) return null;
      const trainees = await tx.enrollment.findMany({
        where: { offeringId: offering.id, status: 'active' },
        select: { studentId: true },
      });
      const payload = sessionCancelledPayload(session.offering.course.name, offering.id, session.startsAt);
      const notices = [
        { userIds: trainees.map((t) => t.studentId), payload },
        // Whoever cancels it already knows.
        { userIds: [session.trainerId].filter((id) => id !== req.user!.id), payload: { ...payload, link: '/teacher/attendance' } },
      ].filter((n) => n.userIds.length > 0);
      for (const n of notices) await tx.notification.createMany({ data: n.userIds.map((userId) => ({ userId, ...n.payload })) });
      return notices;
    });
    for (const n of notice ?? []) await fanOutPush(n.userIds, n.payload);
    res.json({ data: { id: sessionId } });
  } catch (e) {
    next(e);
  }
});

// ─── Roll call ───
const rollCallSchema = z
  .object({
    records: z
      .array(
        z
          .object({
            studentId: z.string().cuid(),
            status: z.nativeEnum(AttendanceStatus),
            notes: z.string().trim().max(300).optional(),
          })
          .strict(),
      )
      .min(1)
      .max(500),
  })
  .strict();

const EARLY_ROLL_CALL_MS = 30 * 60 * 1000;

/**
 * The live session, for whoever may take its roll call: the run's trainer, the
 * session's trainer, or staff who may edit the run. All inside one institution.
 */
async function rollCallSession(
  offeringId: string,
  sessionId: string,
  user: { id: string; role: Role; institutionId: string | null },
) {
  const session = await prisma.courseSession.findFirst({
    where: { id: sessionId, offeringId },
    select: {
      id: true,
      institutionId: true,
      trainerId: true,
      startsAt: true,
      topic: true,
      cancelledAt: true,
      offering: { select: { teacherId: true } },
    },
  });
  if (!session) throw AppError.notFound('الجلسة غير موجودة');
  if (user.role === Role.TEACHER) {
    const institutionId = await resolveCallerInstitutionScope(user.id, user.institutionId);
    const theirs = session.trainerId === user.id || session.offering.teacherId === user.id;
    if (!theirs || institutionId !== session.institutionId) throw AppError.forbidden('هذه الجلسة ليست من جلساتك');
  } else if (user.role === Role.ADMIN || user.role === Role.OWNER) {
    await editableOffering(offeringId, user);
  } else {
    throw AppError.forbidden();
  }
  return session;
}

router.get('/:id/sessions/:sessionId/attendance', authMiddleware, async (req, res, next) => {
  try {
    const { id, sessionId } = req.params as { id: string; sessionId: string };
    await rollCallSession(id, sessionId, req.user!);
    const [enrollments, taken] = await Promise.all([
      prisma.enrollment.findMany({
        where: { offeringId: id, status: 'active' },
        orderBy: [{ student: { firstName: 'asc' } }, { studentId: 'asc' }],
        select: { studentId: true, student: { select: { firstName: true, lastName: true } } },
      }),
      prisma.attendanceSession.findUnique({
        where: { courseSessionId: sessionId },
        select: { records: { select: { studentId: true, status: true } } },
      }),
    ]);
    const status = new Map(taken?.records.map((r) => [r.studentId, r.status]));
    res.json({
      data: enrollments.map((e) => ({
        studentId: e.studentId,
        name: `${e.student.firstName} ${e.student.lastName}`,
        status: status.get(e.studentId) ?? null,
      })),
    });
  } catch (e) {
    next(e);
  }
});

router.post('/:id/sessions/:sessionId/attendance', authMiddleware, validate(rollCallSchema), async (req, res, next) => {
  try {
    const { id, sessionId } = req.params as { id: string; sessionId: string };
    const session = await rollCallSession(id, sessionId, req.user!);
    if (session.startsAt.getTime() - EARLY_ROLL_CALL_MS > Date.now()) {
      throw AppError.conflict('لم تبدأ الجلسة بعد');
    }
    const { records } = req.body as z.infer<typeof rollCallSchema>;
    const studentIds = Array.from(new Set(records.map((r) => r.studentId)));
    if (studentIds.length !== records.length) throw AppError.badRequest('طالب مكرر في السجلات');
    const enrolled = await prisma.enrollment.count({ where: { offeringId: id, studentId: { in: studentIds } } });
    if (enrolled !== studentIds.length) throw AppError.badRequest('تحتوي السجلات على طلاب غير مسجّلين في هذا المقرر');

    const attendanceId = await prisma.$transaction(async (tx) => {
      // Run first, then session: the order a run cancellation locks them. The other
      // way round deadlocks, because saving attendance also locks the run.
      await tx.$queryRaw`SELECT 1 FROM "CourseOffering" WHERE id = ${id} FOR SHARE`;
      // Lock the session row: a cancel running now must see this roll call, or stop it.
      await tx.$queryRaw`SELECT 1 FROM "CourseSession" WHERE id = ${sessionId} FOR UPDATE`;
      const live = await tx.courseSession.findFirst({ where: { id: sessionId, cancelledAt: null }, select: { id: true } });
      if (!live) throw AppError.conflict('أُلغيت هذه الجلسة');
      const row = await tx.attendanceSession.upsert({
        where: { courseSessionId: sessionId },
        update: {},
        create: { offeringId: id, date: session.startsAt, courseSessionId: sessionId, topic: session.topic },
      });
      const replaced = { sessionId: row.id, studentId: { in: studentIds } };
      const before = await tx.attendanceRecord.findMany({ where: replaced, select: { studentId: true, notes: true } });
      const noteOf = new Map(before.map((r) => [r.studentId, r.notes]));
      await tx.attendanceRecord.deleteMany({ where: replaced });
      await tx.attendanceRecord.createMany({
        data: records.map((r) => ({
          sessionId: row.id,
          studentId: r.studentId,
          status: r.status,
          notes: r.notes ?? noteOf.get(r.studentId) ?? null,
        })),
      });
      return row.id;
    });
    res.json({ data: { sessionId: attendanceId, count: records.length } });
  } catch (e) {
    // Two runs' sessions never share a row; two of ONE run starting together would.
    if ((e as { code?: string }).code === 'P2002') {
      return next(AppError.conflict('سُجّل حضور جلسة أخرى لهذه الدفعة في الوقت نفسه'));
    }
    next(e);
  }
});

export default router;
