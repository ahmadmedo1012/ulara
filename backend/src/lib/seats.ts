import type { Prisma } from '@prisma/client';
import { AppError } from './errors.js';
import { assertRegistrationWindow, assertRunTakesSeats } from './offering-run.js';

/** A seat given by any route answers the learner's open application for that run. */
export async function settleApplication(
  tx: Prisma.TransactionClient,
  studentId: string,
  offeringId: string,
): Promise<void> {
  await tx.runApplication.updateMany({
    where: { studentId, offeringId, status: { in: ['PENDING', 'WAITLISTED'] } },
    data: { status: 'APPROVED', decidedAt: new Date() },
  });
}

/**
 * Give a student an active seat in an offering, inside the caller's
 * transaction. The offering row lock serializes concurrent claims (the same
 * lock the staff enrolment route takes), so capacity cannot be oversold.
 * A student who already holds an active seat costs none.
 */
export async function claimSeat(
  tx: Prisma.TransactionClient,
  studentId: string,
  offeringId: string,
): Promise<void> {
  await tx.$queryRaw`SELECT id FROM "CourseOffering" WHERE id = ${offeringId} FOR UPDATE`;
  const offering = await tx.courseOffering.findUnique({
    where: { id: offeringId },
    select: {
      capacity: true,
      runStatus: true,
      registrationOpensAt: true,
      registrationClosesAt: true,
      enrollments: { where: { studentId }, select: { status: true } },
    },
  });
  if (!offering) throw AppError.badRequest('المقرر غير موجود بعد الآن');
  if (offering.enrollments[0]?.status === 'active') return;
  assertRunTakesSeats(offering.runStatus);
  assertRegistrationWindow(offering);
  const taken = await tx.enrollment.count({ where: { offeringId, status: 'active' } });
  if (taken >= offering.capacity) throw AppError.conflict('اكتمل العدد في هذا المقرر');
  await tx.enrollment.upsert({
    where: { studentId_offeringId: { studentId, offeringId } },
    create: { offeringId, studentId, status: 'active' },
    update: { status: 'active' },
  });
  await settleApplication(tx, studentId, offeringId);
}
