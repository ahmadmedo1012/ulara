/**
 * Lecture numbers are 1-based («المحاضرة N»). Some stored offerings are still
 * numbered from 0 (older seeds and the old reorder). They are shown shifted by
 * one without rewriting them; order is unchanged.
 */
import type { Prisma } from '@prisma/client';

type Db = Pick<Prisma.TransactionClient, 'lecture'>;

/** Takes every lecture of one offering. */
export function numberedFromOne<T extends { ordinal: number }>(lectures: T[]): T[] {
  return lectures.some((l) => l.ordinal === 0)
    ? lectures.map((l) => ({ ...l, ordinal: l.ordinal + 1 }))
    : lectures;
}

/** What to add to a single stored ordinal of this offering before showing it. */
export async function lectureNumberShift(db: Db, offeringId: string): Promise<0 | 1> {
  const zero = await db.lecture.findFirst({ where: { offeringId, ordinal: 0 }, select: { id: true } });
  return zero ? 1 : 0;
}

/**
 * Every write that reads or sets lecture numbers takes this first, so an edit
 * that shifts the rows cannot interleave with an append or a reorder.
 */
export async function lockLectureNumbers(tx: Prisma.TransactionClient, offeringId: string): Promise<void> {
  await tx.$queryRaw`SELECT "id" FROM "CourseOffering" WHERE "id" = ${offeringId} FOR UPDATE`;
}

/**
 * Before a teacher sets a number by hand: the number they typed is on the shown
 * (1-based) scale, so put the stored rows on that scale too. The caller holds
 * lockLectureNumbers, which keeps two edits from shifting twice.
 */
export async function storeNumberedFromOne(tx: Prisma.TransactionClient, offeringId: string): Promise<void> {
  if (await lectureNumberShift(tx, offeringId)) {
    await tx.lecture.updateMany({ where: { offeringId }, data: { ordinal: { increment: 1 } } });
  }
}
