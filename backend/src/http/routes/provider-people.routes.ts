/**
 * A training provider has no faculties, so its people cannot come through
 * university sign-up or the registrar import. Its admin adds them here.
 * Mounted at /offerings ahead of the offerings router.
 */
import { randomBytes } from 'node:crypto';
import { Router } from 'express';
import { Role, type Prisma } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '../../db.js';
import { authMiddleware } from '../middleware/auth.js';
import { requireRole } from '../middleware/requireRole.js';
import { validate } from '../validate.js';
import { createRouteLimiter } from '../middleware/rateLimit.js';
import { AppError } from '../../lib/errors.js';
import { hashPassword } from '../../lib/password.js';
import { mayLearnIn } from '../../lib/eligibility.js';
import { assertRunTakesSeats } from '../../lib/offering-run.js';
import { settleApplication } from '../../lib/seats.js';
import { addedToRunPayload } from '../../modules/notifications/core.js';
import { fanOutPush } from '../../modules/notifications/push.js';
import { mayOmitDepartment } from '../../lib/institution-capabilities.js';
import { institutionContextRequiredError, resolveCallerInstitutionScope } from '../../lib/profile-scoping.js';
import { arabicInitials } from '../../modules/auth/auth.service.js';
import { editableOffering } from './course-sessions.routes.js';

const person = {
  email: z.string().trim().toLowerCase().email().max(120),
  firstName: z.string().trim().min(1).max(60),
  lastName: z.string().trim().min(1).max(60),
};
const traineeSchema = z.object(person).strict();
const trainerSchema = z.object({ ...person, specialty: z.string().trim().min(2).max(120) }).strict();

const TAKEN = 'هذا البريد مسجّل لحساب آخر في المنصّة';

/** The caller's own provider. The platform owner has none, so names it by the run. */
async function providerOf(actorId: string, institutionId: string | null): Promise<string> {
  if (!institutionId) throw institutionContextRequiredError();
  if (!(await mayOmitDepartment(actorId, institutionId))) {
    throw AppError.forbidden('إضافة الأشخاص مباشرة متاحة لمزوّدي التدريب فقط');
  }
  return institutionId;
}

/** A new account that only its owner can open: the password is random and thrown away. */
async function createMember(
  tx: Prisma.TransactionClient,
  passwordHash: string,
  input: z.infer<typeof traineeSchema>,
  role: Role,
  institutionId: string,
) {
  const user = await tx.user.create({
    data: {
      email: input.email,
      passwordHash,
      role,
      firstName: input.firstName,
      lastName: input.lastName,
      avatarInitials: arabicInitials(input.firstName, input.lastName),
      avatarColor: '#4F8EF7',
    },
  });
  const membership = await tx.membership.create({
    data: { userId: user.id, institutionId, role, isActive: true },
  });
  return { userId: user.id, membershipId: membership.id };
}

const unusablePassword = () => hashPassword(randomBytes(32).toString('base64url'));

const router = Router();
// Each call creates an account or says an email is taken, so bound it per admin.
const addPersonLimiter = createRouteLimiter({ windowMs: 60_000, max: 30 });

router.post('/trainers', authMiddleware, requireRole(Role.ADMIN), addPersonLimiter, validate(trainerSchema), async (req, res, next) => {
  try {
    const institutionId = await providerOf(req.user!.id, await resolveCallerInstitutionScope(req.user!.id, req.user!.institutionId));
    const input = req.body as z.infer<typeof trainerSchema>;
    const passwordHash = await unusablePassword();
    const userId = await prisma.$transaction(async (tx) => {
      if (await tx.user.findUnique({ where: { email: input.email }, select: { id: true } })) {
        throw AppError.conflict(TAKEN);
      }
      const made = await createMember(tx, passwordHash, input, Role.TEACHER, institutionId);
      await tx.teacherProfile.create({
        data: { userId: made.userId, membershipId: made.membershipId, specialty: input.specialty },
      });
      await tx.auditLog.create({
        data: { userId: req.user!.id, institutionId, action: 'PROVIDER_TRAINER_ADDED', resourceType: 'User', resourceId: made.userId },
      });
      return made.userId;
    });
    res.status(201).json({ data: { userId } });
  } catch (e) { next(e); }
});

router.post('/:id/trainees', authMiddleware, requireRole(Role.ADMIN, Role.OWNER), addPersonLimiter, validate(traineeSchema), async (req, res, next) => {
  try {
    const offeringId = req.params.id!;
    const offering = await editableOffering(offeringId, req.user!);
    const institutionId = await providerOf(req.user!.id, offering.course.institutionId);
    const input = req.body as z.infer<typeof traineeSchema>;
    const passwordHash = await unusablePassword();
    const result = await prisma.$transaction(async (tx) => {
      // The same lock every seat path takes.
      await tx.$queryRaw`SELECT id FROM "CourseOffering" WHERE id = ${offeringId} FOR UPDATE`;
      const run = await tx.courseOffering.findUniqueOrThrow({
        where: { id: offeringId },
        select: { capacity: true, runStatus: true, course: { select: { name: true } }, _count: { select: { enrollments: { where: { status: 'active' } } } } },
      });
      // Staff may add outside the registration window, as the enrolment route does.
      assertRunTakesSeats(run.runStatus);

      const known = await tx.user.findUnique({
        where: { email: input.email },
        select: { id: true, role: true, memberships: { where: { institutionId, isActive: true }, select: { role: true } } },
      });
      // An account from elsewhere is never pulled in without its owner's say.
      if (known && !(known.memberships[0] && mayLearnIn(known.role, known.memberships[0].role))) {
        throw AppError.conflict(TAKEN);
      }
      const studentId = known?.id ?? (await createMember(tx, passwordHash, input, Role.STUDENT, institutionId)).userId;
      const where = { studentId_offeringId: { studentId, offeringId } };
      const seat = await tx.enrollment.findUnique({ where, select: { status: true } });
      if (seat?.status === 'active') throw AppError.conflict('المتدرّب مسجّل مسبقًا في هذه الدفعة');
      if (run._count.enrollments >= run.capacity) throw AppError.conflict('اكتمل العدد في هذه الدفعة');
      await tx.enrollment.upsert({
        where,
        create: { studentId, offeringId, status: 'active' },
        update: { status: 'active' },
      });
      await settleApplication(tx, studentId, offeringId);
      await tx.auditLog.create({
        data: {
          userId: req.user!.id,
          institutionId,
          action: 'PROVIDER_TRAINEE_ADDED',
          resourceType: 'CourseOffering',
          resourceId: offeringId,
          metadata: { studentId, newAccount: !known },
        },
      });
      // A new account is reached by the link the admin hands over; an existing one is told here.
      const notice = known ? addedToRunPayload(run.course.name, offeringId) : null;
      if (notice) await tx.notification.create({ data: { userId: studentId, ...notice } });
      return { userId: studentId, created: !known, notice };
    });
    const { notice, ...data } = result;
    if (notice) await fanOutPush([data.userId], notice);
    res.status(201).json({ data });
  } catch (e) { next(e); }
});

export default router;
