/**
 * Self-enrolment for dated course runs (PROMPT 19 D3): a learner applies, the
 * provider or department admin decides, and a full run keeps an ordered
 * waiting list. An application is never a seat: only approval creates the
 * Enrollment, under the same offering row lock every seat path takes.
 */
import { Router } from 'express';
import { Prisma, Role, RunApplicationStatus, RunStatus, RunVisibility } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '../../db.js';
import { authMiddleware } from '../middleware/auth.js';
import { requireRole } from '../middleware/requireRole.js';
import { validate } from '../validate.js';
import { createRouteLimiter } from '../middleware/rateLimit.js';
import { AppError } from '../../lib/errors.js';
import { mayLearnIn } from '../../lib/eligibility.js';
import { assertRegistrationWindow, assertRunTakesSeats } from '../../lib/offering-run.js';
import { institutionContextRequiredError, resolveCallerInstitutionScope } from '../../lib/profile-scoping.js';
import { fanOutPush } from '../../modules/notifications/push.js';
import { applicationDecidedPayload, seatWithdrawnPayload } from '../../modules/notifications/core.js';
import { hasRecordedWork } from '../../lib/seats.js';
import { editableOffering } from './course-sessions.routes.js';

const router = Router();
router.use(authMiddleware);

const writeLimiter = createRouteLimiter({ windowMs: 60_000, limit: 30 });
const applySchema = z.object({ offeringId: z.string().cuid() }).strict();

const WAITING: RunApplicationStatus[] = ['PENDING', 'WAITLISTED'];

const runSummary = {
  id: true,
  term: true,
  capacity: true,
  startsAt: true,
  endsAt: true,
  registrationOpensAt: true,
  registrationClosesAt: true,
  deliveryMode: true,
  runStatus: true,
  priceMillimes: true,
  course: { select: { code: true, name: true } },
} satisfies Prisma.CourseOfferingSelect;

/** The caller's institution, and only if they learn there. */
async function learnerInstitution(user: { id: string; institutionId: string | null }): Promise<string> {
  const institutionId = await resolveCallerInstitutionScope(user.id, user.institutionId);
  if (!institutionId) throw institutionContextRequiredError();
  const account = await prisma.user.findUniqueOrThrow({
    where: { id: user.id },
    select: { role: true, memberships: { where: { institutionId, isActive: true }, select: { role: true } } },
  });
  if (!mayLearnIn(account.role, account.memberships[0]?.role)) {
    throw AppError.forbidden('طلب التسجيل متاح للمتعلّمين فقط');
  }
  return institutionId;
}

const lockRun = (tx: Prisma.TransactionClient, offeringId: string) =>
  tx.$queryRaw`SELECT id FROM "CourseOffering" WHERE id = ${offeringId} FOR UPDATE`;

/** 1-based place in the waiting list, or null when not waiting in it. */
async function queuePosition(row: { id: string; offeringId: string; status: RunApplicationStatus; queuedAt: Date }) {
  if (row.status !== 'WAITLISTED') return null;
  const ahead = await prisma.runApplication.count({
    where: {
      offeringId: row.offeringId,
      status: 'WAITLISTED',
      OR: [{ queuedAt: { lt: row.queuedAt } }, { queuedAt: row.queuedAt, id: { lt: row.id } }],
    },
  });
  return ahead + 1;
}

/**
 * Why a learner can no longer give up an approved seat themselves, or null when
 * they can: only before the run starts, and before anything is recorded on them.
 */
async function withdrawalBlocker(
  db: Prisma.TransactionClient,
  studentId: string,
  offeringId: string,
): Promise<string | null> {
  const now = new Date();
  const run = await db.courseOffering.findUniqueOrThrow({
    where: { id: offeringId },
    select: {
      runStatus: true,
      startsAt: true,
      enrollments: { where: { studentId, status: 'active' }, select: { id: true } },
      sessions: { where: { cancelledAt: null, startsAt: { lte: now } }, take: 1, select: { id: true } },
    },
  });
  if (run.enrollments.length === 0) return 'لست مسجّلًا في هذه الدورة';
  if (run.runStatus === RunStatus.CANCELLED) return 'أُلغيت هذه الدورة';
  if ((run.startsAt && run.startsAt <= now) || run.sessions.length > 0) {
    return 'بدأت الدورة، تواصل مع الجهة المنظِّمة للانسحاب';
  }
  // A run with no start date never "starts": anything recorded keeps the seat too.
  if (await hasRecordedWork(db, studentId, offeringId)) {
    return 'سُجّلت لك أعمال في هذه الدورة، تواصل مع الجهة المنظِّمة للانسحاب';
  }
  return null;
}

// Publicly listed runs of the caller's institution that are taking applications.
router.get('/runs', async (req, res, next) => {
  try {
    const institutionId = await learnerInstitution(req.user!);
    const now = new Date();
    const runs = await prisma.courseOffering.findMany({
      where: {
        course: { institutionId },
        runStatus: RunStatus.OPEN,
        visibility: RunVisibility.PUBLIC,
        AND: [
          { OR: [{ registrationOpensAt: null }, { registrationOpensAt: { lte: now } }] },
          { OR: [{ registrationClosesAt: null }, { registrationClosesAt: { gte: now } }] },
          { OR: [{ endsAt: null }, { endsAt: { gte: now } }] },
        ],
      },
      orderBy: [{ startsAt: 'asc' }, { id: 'asc' }],
      take: 100,
      select: {
        ...runSummary,
        _count: { select: { enrollments: { where: { status: 'active' } }, applications: { where: { status: 'WAITLISTED' } } } },
        enrollments: { where: { studentId: req.user!.id, status: 'active' }, select: { id: true } },
        applications: { where: { studentId: req.user!.id }, select: { id: true, status: true } },
      },
    });
    res.json({
      data: runs.map(({ _count, enrollments, applications, ...run }) => ({
        ...run,
        full: _count.enrollments >= run.capacity || _count.applications > 0,
        enrolled: enrollments.length > 0,
        application: applications[0] ?? null,
      })),
    });
  } catch (e) { next(e); }
});

router.get('/me', async (req, res, next) => {
  try {
    const rows = await prisma.runApplication.findMany({
      where: { studentId: req.user!.id },
      orderBy: { queuedAt: 'desc' },
      take: 100,
      select: { id: true, offeringId: true, status: true, queuedAt: true, decidedAt: true, offering: { select: runSummary } },
    });
    res.json({
      data: await Promise.all(rows.map(async (row) => ({
        ...row,
        position: await queuePosition(row),
        canWithdraw: row.status === 'APPROVED' && (await withdrawalBlocker(prisma, req.user!.id, row.offeringId)) === null,
      }))),
    });
  } catch (e) { next(e); }
});

router.post('/', writeLimiter, validate(applySchema), async (req, res, next) => {
  try {
    const { offeringId } = req.body as z.infer<typeof applySchema>;
    const studentId = req.user!.id;
    const institutionId = await learnerInstitution(req.user!);
    const row = await prisma.$transaction(async (tx) => {
      await lockRun(tx, offeringId);
      const run = await tx.courseOffering.findUnique({
        where: { id: offeringId },
        select: {
          ...runSummary,
          visibility: true,
          course: { select: { institutionId: true } },
          enrollments: { where: { studentId }, select: { status: true } },
          applications: { where: { studentId }, select: { id: true, status: true } },
          _count: { select: { enrollments: { where: { status: 'active' } }, applications: { where: { status: 'WAITLISTED' } } } },
        },
      });
      // A private or foreign run answers as if it did not exist.
      if (!run || run.course.institutionId !== institutionId || run.visibility === RunVisibility.PRIVATE) {
        throw AppError.notFound('الدورة غير موجودة');
      }
      if (run.runStatus !== RunStatus.OPEN || (run.endsAt && run.endsAt < new Date())) {
        throw AppError.conflict('هذه الدورة لا تقبل طلبات التسجيل');
      }
      assertRegistrationWindow(run);
      if (run.enrollments[0]?.status === 'active') throw AppError.conflict('أنت مسجّل في هذه الدورة');
      const earlier = run.applications[0];
      if (earlier && WAITING.includes(earlier.status)) throw AppError.conflict('لديك طلب قائم لهذه الدورة');
      if (earlier?.status === 'REJECTED') throw AppError.conflict('رُفض طلبك لهذه الدورة، تواصل مع الجهة المنظِّمة');
      // A free seat does not let a newcomer pass people already waiting.
      const status: RunApplicationStatus =
        run._count.enrollments >= run.capacity || run._count.applications > 0 ? 'WAITLISTED' : 'PENDING';
      const fresh = { status, queuedAt: new Date(), decidedAt: null, decidedById: null };
      return tx.runApplication.upsert({
        where: { studentId_offeringId: { studentId, offeringId } },
        create: { studentId, offeringId, ...fresh },
        update: fresh,
        select: { id: true, offeringId: true, status: true, queuedAt: true },
      });
    });
    res.status(201).json({ data: { ...row, position: await queuePosition(row) } });
  } catch (e) { next(e); }
});

router.post('/:id/cancel', writeLimiter, async (req, res, next) => {
  try {
    // One statement, so a decision that lands first is never overwritten.
    const { count } = await prisma.runApplication.updateMany({
      where: { id: req.params.id!, studentId: req.user!.id, status: { in: WAITING } },
      data: { status: 'CANCELLED', decidedAt: new Date() },
    });
    if (count === 0) {
      const own = await prisma.runApplication.findFirst({ where: { id: req.params.id!, studentId: req.user!.id }, select: { id: true } });
      if (!own) throw AppError.notFound('الطلب غير موجود');
      throw AppError.conflict('لا يمكن إلغاء هذا الطلب');
    }
    res.json({ data: { id: req.params.id!, status: 'CANCELLED' } });
  } catch (e) { next(e); }
});

/** The admins who could have approved this seat: the run's institution, inside their faculty scope. */
async function runAdminIds(db: Prisma.TransactionClient, institutionId: string, facultyId: string | null): Promise<string[]> {
  const admins = await db.user.findMany({
    where: { role: Role.ADMIN, isActive: true, memberships: { some: { institutionId, isActive: true, role: Role.ADMIN } } },
    // The scope is read here, on the caller's connection: a pool query inside its
    // transaction times out when no second connection is free.
    select: { id: true, scopeFacultyId: true },
  });
  return admins.filter((a) => !a.scopeFacultyId || a.scopeFacultyId === facultyId).map((a) => a.id);
}

// An approved learner gives the seat back. The waiting list is not promoted:
// the provider still decides who takes the place.
router.post('/:id/withdraw', writeLimiter, async (req, res, next) => {
  try {
    const studentId = req.user!.id;
    const own = await prisma.runApplication.findFirst({
      where: { id: req.params.id!, studentId },
      select: {
        offeringId: true,
        student: { select: { firstName: true, lastName: true } },
        offering: {
          select: { course: { select: { name: true, institutionId: true, department: { select: { facultyId: true } } } } },
        },
      },
    });
    if (!own) throw AppError.notFound('الطلب غير موجود');
    const { offeringId } = own;
    const { course } = own.offering;
    const payload = seatWithdrawnPayload(course.name, `${own.student.firstName} ${own.student.lastName}`);
    const told = await prisma.$transaction(async (tx) => {
      await lockRun(tx, offeringId);
      const claimed = await tx.runApplication.updateMany({
        where: { id: req.params.id!, studentId, status: 'APPROVED' },
        data: { status: 'CANCELLED', decidedAt: new Date(), decidedById: null },
      });
      if (claimed.count === 0) throw AppError.conflict('لا يمكن الانسحاب بهذا الطلب');
      const blocker = await withdrawalBlocker(tx, studentId, offeringId);
      if (blocker) throw AppError.conflict(blocker);
      await tx.enrollment.deleteMany({ where: { studentId, offeringId } });
      await tx.auditLog.create({
        data: {
          userId: studentId,
          institutionId: course.institutionId,
          action: 'RUN_SEAT_WITHDRAWN',
          resourceType: 'RunApplication',
          resourceId: req.params.id!,
          metadata: { studentId, offeringId },
        },
      });
      // Nobody is promoted automatically, so the provider has to hear that a seat is free.
      const ids = await runAdminIds(tx, course.institutionId, course.department?.facultyId ?? null);
      await tx.notification.createMany({ data: ids.map((userId) => ({ userId, ...payload })) });
      return ids;
    });
    await fanOutPush(told, payload);
    res.json({ data: { id: req.params.id!, status: 'CANCELLED' } });
  } catch (e) { next(e); }
});

// Admin queue for one run: applications waiting for a decision, oldest first.
router.get('/', requireRole(Role.ADMIN, Role.OWNER), async (req, res, next) => {
  try {
    const offeringId = z.string().cuid().safeParse(req.query.offeringId);
    if (!offeringId.success) throw AppError.badRequest('حدّد الدورة');
    await editableOffering(offeringId.data, req.user!);
    const rows = await prisma.runApplication.findMany({
      where: { offeringId: offeringId.data, status: { in: WAITING } },
      orderBy: [{ queuedAt: 'asc' }, { id: 'asc' }],
      take: 500,
      select: {
        id: true,
        status: true,
        queuedAt: true,
        student: { select: { id: true, firstName: true, lastName: true, email: true } },
      },
    });
    res.json({ data: rows });
  } catch (e) { next(e); }
});

async function decide(applicationId: string, decision: 'APPROVED' | 'REJECTED', actor: { id: string; role: Role; institutionId: string | null }) {
  const found = await prisma.runApplication.findUnique({ where: { id: applicationId }, select: { offeringId: true } });
  if (!found) throw AppError.notFound('الطلب غير موجود');
  const { offeringId } = found;
  const offering = await editableOffering(offeringId, actor);
  const institutionId = offering.course.institutionId;

  const result = await prisma.$transaction(async (tx) => {
    await lockRun(tx, offeringId);
    const application = await tx.runApplication.findUniqueOrThrow({
      where: { id: applicationId },
      select: { studentId: true, status: true },
    });
    const run = await tx.courseOffering.findUniqueOrThrow({
      where: { id: offeringId },
      select: {
        capacity: true,
        runStatus: true,
        course: { select: { name: true } },
        _count: { select: { enrollments: { where: { status: 'active' } } } },
      },
    });
    const { studentId } = application;
    // Claim first: a cancellation that committed meanwhile wins.
    const claimed = await tx.runApplication.updateMany({
      where: { id: applicationId, status: { in: WAITING } },
      data: { status: decision, decidedAt: new Date(), decidedById: actor.id },
    });
    if (claimed.count === 0) throw AppError.conflict('بُتَّ في هذا الطلب من قبل أو أُلغي');

    if (decision === 'APPROVED') {
      const student = await tx.user.findUniqueOrThrow({
        where: { id: studentId },
        select: { role: true, memberships: { where: { institutionId, isActive: true }, select: { role: true } } },
      });
      if (!student.memberships[0] || !mayLearnIn(student.role, student.memberships[0].role)) {
        throw AppError.conflict('لم يعد صاحب الطلب متعلّمًا في هذه المؤسسة');
      }
      const where = { studentId_offeringId: { studentId, offeringId } };
      const seat = await tx.enrollment.findUnique({ where, select: { status: true } });
      if (seat?.status !== 'active') {
        assertRunTakesSeats(run.runStatus);
        if (run._count.enrollments >= run.capacity) throw AppError.conflict('اكتمل العدد في هذه الدورة');
        await tx.enrollment.upsert({ where, create: { studentId, offeringId, status: 'active' }, update: { status: 'active' } });
      }
    }

    const payload = applicationDecidedPayload(run.course.name, offeringId, decision === 'APPROVED');
    await tx.notification.create({ data: { userId: studentId, ...payload } });
    await tx.auditLog.create({
      data: {
        userId: actor.id,
        institutionId,
        action: decision === 'APPROVED' ? 'RUN_APPLICATION_APPROVED' : 'RUN_APPLICATION_REJECTED',
        resourceType: 'RunApplication',
        resourceId: applicationId,
        metadata: { studentId, offeringId },
      },
    });
    return { studentId, payload };
  });

  await fanOutPush([result.studentId], result.payload);
  return { id: applicationId, status: decision };
}

router.post('/:id/approve', requireRole(Role.ADMIN, Role.OWNER), writeLimiter, async (req, res, next) => {
  try {
    res.json({ data: await decide(req.params.id!, 'APPROVED', req.user!) });
  } catch (e) { next(e); }
});

router.post('/:id/reject', requireRole(Role.ADMIN, Role.OWNER), writeLimiter, async (req, res, next) => {
  try {
    res.json({ data: await decide(req.params.id!, 'REJECTED', req.user!) });
  } catch (e) { next(e); }
});

export default router;
