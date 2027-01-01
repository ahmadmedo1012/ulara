/**
 * Keeps AiKnowledgeChunk in step with the material it copies. Text work only:
 * no model, embedding or other paid call.
 *
 * Who may read a chunk is decided at question time (knowledge.ts viewerScope),
 * so indexing early never widens access. Removals run inside the caller's
 * delete transaction; additions run after the write and never fail it.
 * Every lecture writer locks the Lecture row first, so two cannot interleave.
 */
import type { Prisma } from '@prisma/client';
import { prisma } from '../../db.js';
import { logger } from '../../logger.js';
import { env } from '../../env.js';
import { PostgresDriver } from '../../lib/storage.js';
import { chunkText, formatMinSec, groupTranscriptWindows, parseSrtVtt } from './knowledge.js';

/* NO KEY: indexers and removals still queue behind each other, while rows that
 * only reference the lecture (watch progress) are not held up. */
const lockLecture = (tx: Prisma.TransactionClient, id: string) =>
  tx.$queryRaw`SELECT 1 FROM "Lecture" WHERE id = ${id} FOR NO KEY UPDATE`;

/** A slow store must not hold the save (or the lock) for its own 30s timeout. */
const READ_BUDGET_MS = 5_000;

/** A transcript in the platform's own storage; an external URL is never fetched. */
async function readPlatformText(tx: Prisma.TransactionClient, url: string | null): Promise<string | null> {
  const prefix = '/api/v1/files/';
  if (!url?.startsWith(prefix)) return null;
  const key = url.slice(prefix.length);
  let timer: NodeJS.Timeout | undefined;
  try {
    // Database storage reads on this transaction's connection: asking the pool
    // for a second one while holding the first can starve it.
    if (env.STORAGE_DRIVER === 'postgres') {
      return (await new PostgresDriver(tx.binaryObject).get(key))?.toString('utf8') ?? null;
    }
    const { getStorage } = await import('../../lib/storage.js');
    const late = new Promise<null>((resolve) => { timer = setTimeout(resolve, READ_BUDGET_MS, null); });
    const bytes = await Promise.race([getStorage().get(key), late]);
    return bytes === null ? null : bytes.toString('utf8');
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

/** Rebuild one lecture's transcript windows and checkpoint passages. */
export async function indexLecture(lectureId: string): Promise<{ indexed: number; skippedTranscript: boolean }> {
  return prisma.$transaction(async (tx) => {
    await lockLecture(tx, lectureId);
    const lecture = await tx.lecture.findUnique({
      where: { id: lectureId },
      select: {
        title: true,
        transcriptUrl: true,
        offering: { select: { course: { select: { institutionId: true } } } },
        checkpoints: { select: { id: true, question: true, explanation: true, triggerSec: true } },
      },
    });
    if (!lecture) return { indexed: 0, skippedTranscript: false };
    // Read under the lock: a newer upload is indexed after this one, never before.
    const text = await readPlatformText(tx, lecture.transcriptUrl);
    // Unreadable is not removed: keep the passages indexed before.
    const skippedTranscript = text === null && lecture.transcriptUrl !== null;
    const chunk = (sourceType: string, sourceId: string, atSec: number, content: string) => ({
      institutionId: lecture.offering.course.institutionId,
      sourceType,
      sourceId,
      title: lecture.title,
      locator: formatMinSec(atSec),
      url: `/student/lectures/${lectureId}?t=${Math.floor(atSec)}`,
      content,
    });
    // Only SRT/VTT parses; anything else yields no cues.
    const windows = text === null ? [] : groupTranscriptWindows(parseSrtVtt(text));
    const rows = [
      ...windows.map((w) => chunk('lecture', lectureId, w.startSec, w.text)),
      ...lecture.checkpoints.flatMap((cp) => {
        const body = [cp.question, cp.explanation].filter((t) => t?.trim()).join('\n');
        return body === '' ? [] : [chunk('checkpoint', cp.id, cp.triggerSec, body)];
      }),
    ];
    if (!skippedTranscript) await tx.aiKnowledgeChunk.deleteMany({ where: { sourceType: 'lecture', sourceId: lectureId } });
    await tx.aiKnowledgeChunk.deleteMany({
      where: { sourceType: 'checkpoint', sourceId: { in: lecture.checkpoints.map((cp) => cp.id) } },
    });
    // A renamed lecture renames the passages that were kept.
    if (skippedTranscript) {
      await tx.aiKnowledgeChunk.updateMany({ where: { sourceType: 'lecture', sourceId: lectureId }, data: { title: lecture.title } });
    }
    if (rows.length > 0) await tx.aiKnowledgeChunk.createMany({ data: rows });
    return { indexed: rows.length, skippedTranscript };
  }, { timeout: 20_000 });
}

/** Rebuild one course's description passages. */
export async function indexCourse(courseId: string): Promise<number> {
  return prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT 1 FROM "Course" WHERE id = ${courseId} FOR UPDATE`;
    const course = await tx.course.findUnique({
      where: { id: courseId },
      select: { institutionId: true, name: true, description: true },
    });
    if (!course) return 0;
    await tx.aiKnowledgeChunk.deleteMany({ where: { sourceType: 'course', sourceId: courseId } });
    const rows = chunkText(course.description ?? '').map((content) => ({
      institutionId: course.institutionId,
      sourceType: 'course',
      sourceId: courseId,
      title: course.name,
      content,
    }));
    if (rows.length > 0) await tx.aiKnowledgeChunk.createMany({ data: rows });
    return rows.length;
  });
}

/** After a saved write: an index failure is logged and the next change or reindex repairs it. */
export async function indexQuietly(work: Promise<unknown>, ids: Record<string, string>): Promise<void> {
  try {
    await work;
  } catch (err) {
    logger.warn({ err, ...ids }, 'ai knowledge indexing failed (non-blocking)');
  }
}

/** Call before deleting a lecture, in the same transaction. */
export async function removeLectureKnowledge(tx: Prisma.TransactionClient, lectureId: string): Promise<void> {
  await lockLecture(tx, lectureId);
  const checkpoints = await tx.lectureCheckpoint.findMany({ where: { lectureId }, select: { id: true } });
  await tx.aiKnowledgeChunk.deleteMany({
    where: { sourceId: { in: [lectureId, ...checkpoints.map((cp) => cp.id)] }, sourceType: { in: ['lecture', 'checkpoint'] } },
  });
}

/** Call before deleting a checkpoint, in the same transaction. */
export async function removeCheckpointKnowledge(
  tx: Prisma.TransactionClient,
  lectureId: string,
  checkpointId: string,
): Promise<void> {
  await lockLecture(tx, lectureId);
  await tx.aiKnowledgeChunk.deleteMany({ where: { sourceType: 'checkpoint', sourceId: checkpointId } });
}

/** Passages whose lecture, checkpoint or course is gone (deleted before removal was automatic). */
export async function removeOrphanKnowledge(institutionId: string): Promise<number> {
  return prisma.$executeRaw`
    DELETE FROM "AiKnowledgeChunk" k WHERE k."institutionId" = ${institutionId} AND (
      (k."sourceType" = 'lecture' AND NOT EXISTS (SELECT 1 FROM "Lecture" l WHERE l.id = k."sourceId"))
      OR (k."sourceType" = 'checkpoint' AND NOT EXISTS (SELECT 1 FROM "LectureCheckpoint" c WHERE c.id = k."sourceId"))
      OR (k."sourceType" = 'course' AND NOT EXISTS (SELECT 1 FROM "Course" c WHERE c.id = k."sourceId")))`;
}
