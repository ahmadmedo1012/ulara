/** Course-run fields of a CourseOffering (migration 0011). Informational: nothing enforces them yet. */
import { DeliveryMode, RunStatus, RunVisibility } from '@prisma/client';
import { z } from 'zod';
import { AppError } from './errors.js';

const instant = z.string().datetime({ offset: true }).transform((s) => new Date(s)).nullable().optional();

export const runFieldsShape = {
  startsAt: instant,
  endsAt: instant,
  registrationOpensAt: instant,
  registrationClosesAt: instant,
  deliveryMode: z.nativeEnum(DeliveryMode).nullable().optional(),
  visibility: z.nativeEnum(RunVisibility).optional(),
  runStatus: z.nativeEnum(RunStatus).nullable().optional(),
  priceMillimes: z.number().int().min(0).max(1_000_000_000).nullable().optional(),
};

type Window = {
  startsAt?: Date | null;
  endsAt?: Date | null;
  registrationOpensAt?: Date | null;
  registrationClosesAt?: Date | null;
};

/** A cancelled or closed run takes no new seats. No status (university terms) is open. */
export function assertRunTakesSeats(runStatus: RunStatus | null | undefined): void {
  if (runStatus === RunStatus.CANCELLED) throw AppError.conflict('أُلغيت هذه الدورة ولا تقبل التسجيل');
  if (runStatus === RunStatus.CLOSED) throw AppError.conflict('أُغلق التسجيل في هذه الدورة');
}

/** Call with the values the row will hold after the write. */
export function assertRunWindows(run: Window): void {
  if (run.startsAt && run.endsAt && run.endsAt < run.startsAt) {
    throw AppError.badRequest('تاريخ نهاية الدورة يسبق تاريخ بدايتها');
  }
  if (run.registrationOpensAt && run.registrationClosesAt && run.registrationClosesAt < run.registrationOpensAt) {
    throw AppError.badRequest('موعد إغلاق التسجيل يسبق موعد فتحه');
  }
}
