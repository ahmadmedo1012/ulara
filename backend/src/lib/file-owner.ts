/**
 * Who a stored file belongs to. The serving routes grant through a row that
 * names the file, and those paths are typed by users, so a row alone proves
 * nothing: the file belongs to the FIRST row that named it, and a later row
 * elsewhere neither grants access nor may be written.
 */
import type { Prisma } from '@prisma/client';
import { prisma } from '../db.js';
import { AppError } from './errors.js';

const named = (filename: string) => ({ endsWith: `/${filename}` });

/** Runs that may share a file with the one that attached it: same course or same teacher. */
const sameHands = (run: { courseId: string; teacherId: string | null }): Prisma.CourseOfferingWhereInput => ({
  OR: [{ courseId: run.courseId }, ...(run.teacherId === null ? [] : [{ teacherId: run.teacherId }])],
});

const runOwner = { select: { courseId: true, teacherId: true, course: { select: { institutionId: true } } } } as const;

/** Narrows the material grant to the side that owns the file; null when it is not the caller's institution. */
export async function materialOwnerScope(filename: string, institutionId: string): Promise<Prisma.MaterialWhereInput | null> {
  const first = await prisma.material.findFirst({
    where: { url: named(filename) },
    orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
    select: { offering: runOwner },
  });
  return first?.offering.course.institutionId === institutionId ? { offering: sameHands(first.offering) } : null;
}

/** The same for research papers, which belong to one student. */
export async function paperOwnerScope(filename: string, institutionId: string): Promise<Prisma.ResearchPaperWhereInput | null> {
  const first = await prisma.researchPaper.findFirst({
    where: { fileUrl: named(filename) },
    orderBy: [{ uploadedAt: 'asc' }, { id: 'asc' }],
    select: { institutionId: true, studentId: true },
  });
  return first?.institutionId === institutionId ? { studentId: first.studentId } : null;
}

/**
 * Whether the scan may read a paper's file: the stored address is decoded the
 * way the reader decodes it, and the file's owner must be this student.
 */
export async function paperReadsOwnFile(paper: { fileUrl: string | null; studentId: string; institutionId: string }): Promise<boolean> {
  if (!paper.fileUrl?.startsWith('/api/v1/files/papers/')) return true;
  let filename: string;
  try {
    filename = decodeURIComponent(paper.fileUrl.slice('/api/v1/files/papers/'.length));
  } catch {
    return false;
  }
  const owner = await paperOwnerScope(filename, paper.institutionId);
  return owner?.studentId === paper.studentId;
}

/**
 * The runs whose lectures may grant a lecture file. A transcript's name starts with
 * its lecture's id, so only that lecture counts.
 */
export async function lectureFileRuns(filename: string, servingPath: Prisma.LectureWhereInput): Promise<string[]> {
  if (filename.toLowerCase().endsWith('.vtt')) {
    const own = await prisma.lecture.findFirst({
      where: { id: filename.slice(0, filename.indexOf('.')), ...servingPath },
      select: { offeringId: true },
    });
    return own ? [own.offeringId] : [];
  }
  const first = await prisma.lecture.findFirst({
    where: servingPath,
    orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
    select: { offering: runOwner },
  });
  if (!first) return [];
  const rows = await prisma.lecture.findMany({
    where: {
      ...servingPath,
      offering: { ...sameHands(first.offering), course: { institutionId: first.offering.course.institutionId } },
    },
    orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
    select: { offeringId: true },
  });
  return [...new Set(rows.map((r) => r.offeringId))];
}

const PLATFORM_FILE = /^\/api\/v1\/files\/(lectures|materials|papers)\/([^/?#]+)$/;

/**
 * Before a row is written with a user-typed URL: refuse a platform file that
 * another institution (for a paper, another student) already names. A video
 * is refused outside its own course and teacher too: rows are ranked by their
 * age, so an older lecture re-pointed at it would otherwise become the owner.
 */
export async function assertMayNameFile(
  url: string,
  by: { institutionId: string; studentId?: string; run?: { courseId: string; teacherId: string | null } },
): Promise<void> {
  const [, space, filename] = PLATFORM_FILE.exec(url) ?? [];
  if (!space || !filename) return;
  // Names the platform mints are plain; an encoded one only disguises another.
  if (filename.includes('%')) throw AppError.forbidden('هذا الملف لا يخصك');
  const otherInstitution = { offering: { course: { institutionId: { not: by.institutionId } } } };
  const taken =
    space === 'lectures'
      ? // A transcript is written by the platform, never typed.
        filename.toLowerCase().endsWith('.vtt') ||
        (await prisma.lecture.findFirst({
          where: {
            videoUrl: url,
            ...(by.run
              ? { NOT: { offering: { ...sameHands(by.run), course: { institutionId: by.institutionId } } } }
              : otherInstitution),
          },
          select: { id: true },
        }))
      : space === 'materials'
        ? await prisma.material.findFirst({ where: { url: named(filename), ...otherInstitution }, select: { id: true } })
        : await prisma.researchPaper.findFirst({
            where: {
              fileUrl: named(filename),
              OR: [
                { institutionId: { not: by.institutionId } },
                ...(by.studentId === undefined ? [] : [{ studentId: { not: by.studentId } }]),
              ],
            },
            select: { id: true },
          });
  if (taken) throw AppError.forbidden('هذا الملف لا يخصك');
}
