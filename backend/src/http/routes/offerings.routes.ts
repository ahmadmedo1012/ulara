import express, { Router } from 'express';
import { AssignmentType, GradeKind, MaterialType, Role } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '../../db.js';
import { authMiddleware } from '../middleware/auth.js';
import { requireRole } from '../middleware/requireRole.js';
import { createRouteLimiter } from '../middleware/rateLimit.js';
import { validate } from '../validate.js';
import { assertOfferingAccess } from '../../lib/permissions.js';
import { isSanctionedMediaUrl } from '../../lib/sanctioned-url.js';
import { assertMayNameFile } from '../../lib/file-owner.js';
import { AppError } from '../../lib/errors.js';
import { getGovernanceScope } from '../../lib/governance.js';
import { mayTeachIn } from '../../lib/eligibility.js';
import { assertRunWindows, runFieldsShape } from '../../lib/offering-run.js';
import { attendancePctFromSessions, sessionsCountingFor } from '../../lib/risk.js';
import { issuesRunCertificates } from '../../lib/institution-capabilities.js';
import {
  resolveCallerInstitutionScope,
  institutionContextRequiredError,
  assertOfferingInCallerInstitution,
} from '../../lib/profile-scoping.js';
import { cursorPaginationSchema, pageWindow, pageResult } from '../../lib/pagination.js';
import { logger } from '../../logger.js';
import {
  buildStorageKey,
  generateStorageId,
  getStorage,
  materialFilenameToServingPath,
} from '../../lib/storage.js';
// Upload guards (magic bytes / size cap) — the files.routes pure layer.
// Route-module helper import, same precedent as offeringVisibilityFilter
// above (no cycle: files.routes imports nothing from this file).
import {
  isPdfMagicBytes,
  isUploadSizeOk,
  assertOfferingInstitutionForUpload,
  MAX_UPLOAD_PDF_BYTES,
} from './files.routes.js';
// r323 B3.3 — the academic tell: materials/assignments fire to the
// offering's active students (payloads pure-tested in notifications/core).
import { assignmentCreatedPayload, materialCreatedPayload, runCancelledPayload } from '../../modules/notifications/core.js';
import { notifyOfferingStudents, notifyOfferingStudentsTx } from '../../modules/notifications/fire.js';
import { fanOutPush } from '../../modules/notifications/push.js';
// The list-side role/visibility twin of assertOfferingAccess — shared
// with GET /courses/:id and the global search (its docblock names this
// file's consumers). Importing a route module for a helper follows the
// search.routes.ts precedent (no cycle: courses.routes does not import
// this file).
import { offeringVisibilityFilter } from './courses.routes.js';

const router = Router();
router.use(authMiddleware);

// ─── Catalog list (announcement OFFERING scoping — 17-E7's gap) ───

/** Roles allowed to enumerate offerings: the announcement authors who
 *  may target an ARBITRARY offering (ADMIN/QUALITY/OWNER — the
 *  permission map in social.routes.ts grants them `offering: 'any'`)
 *  plus TEACHER, whose rows stay teacher-scoped through
 *  offeringVisibilityFilter (never wider than what they may announce
 *  to). STUDENT is excluded — students reach offerings through their
 *  enrolled surfaces. Pinned DB-free by tests/modules/offerings-logic.test.ts. */
export const OFFERINGS_LIST_ROLES: readonly Role[] = [Role.TEACHER, Role.ADMIN, Role.OWNER, Role.QUALITY];

/** GET /offerings query — the platform keyset schema with this
 *  surface's 200-row cap (default 20). r444 (offset→cursor lane):
 *  the picker list joins the keyset contract (the r395 pattern,
 *  additive — users/admin-extras/owner/permissions/institutional
 *  already ride it): `?cursor=` walks stably under new offerings;
 *  without it the window is byte-identical. */
export const offeringsListQuerySchema = cursorPaginationSchema.extend({
  limit: z.coerce.number().int().positive().max(200).default(20),
});

/**
 * The minimal row of GET /offerings — exactly what an announcement
 * OFFERING scope picker needs (id + course name/code + term), nothing
 * more: teacher identity, room, capacity and schedule stay off this
 * wire (the detail surface owns them, behind assertOfferingAccess).
 */
export function offeringListRow(
  o: { id: string; term: string; course: { name: string; code: string } },
): { id: string; term: string; course: { name: string; code: string } } {
  return { id: o.id, term: o.term, course: { name: o.course.name, code: o.course.code } };
}

router.get(
  '/',
  requireRole(...OFFERINGS_LIST_ROLES),
  validate(offeringsListQuerySchema, 'query'),
  async (req, res, next) => {
    try {
      const { page, limit, cursor, q } = req.query as unknown as {
        page: number;
        limit: number;
        cursor?: string;
        q?: string;
      };
      /* r179 (phase-5): an ADMIN/QUALITY caller MUST hold a DB-verified
       * institution context (403 without one) — the picker lists THEIR
       * institution's offerings only (the Course→institutionId chain;
       * a contextless oversight caller never gets the platform-wide
       * mix). TEACHER rows stay ownership-scoped; OWNER stays
       * platform-wide. */
      const callerInstitution =
        req.user!.role === Role.ADMIN || req.user!.role === Role.QUALITY
          ? await resolveCallerInstitutionScope(req.user!.id, req.user!.institutionId)
          : null;
      if (
        (req.user!.role === Role.ADMIN || req.user!.role === Role.QUALITY) &&
        !callerInstitution
      ) {
        throw institutionContextRequiredError();
      }
      // Role-scoped rows (TEACHER sees only what they teach) + the
      // standard q filter over the course name/code a picker searches by.
      const where = {
        ...offeringVisibilityFilter(req.user!.role, req.user!.id),
        ...(callerInstitution ? { course: { institutionId: callerInstitution } } : {}),
        ...(q
          ? {
              OR: [
                { course: { name: { contains: q, mode: 'insensitive' as const } } },
                { course: { code: { contains: q, mode: 'insensitive' as const } } },
              ],
            }
          : {}),
      };
      const [rows, total] = await Promise.all([
        prisma.courseOffering.findMany({
          where,
          ...pageWindow({ page, limit, cursor }),
          // Course-name order — the shape a scope picker browses in;
          // code breaks ties, and the id is the deterministic cursor
          // tiebreaker (r444) so the keyset walk never skips/dups a row.
          orderBy: [{ course: { name: 'asc' } }, { course: { code: 'asc' } }, { id: 'asc' }],
          select: { id: true, term: true, course: { select: { name: true, code: true } } },
        }),
        prisma.courseOffering.count({ where }),
      ]);
      const paged = pageResult(rows, { page, limit, cursor }, total);
      res.json({ data: paged.rows.map(offeringListRow), meta: paged.meta });
    } catch (e) {
      next(e);
    }
  },
);

/** A course's runs with their run fields, for the staff who may edit them. */
router.get(
  '/runs',
  requireRole(Role.ADMIN, Role.OWNER),
  validate(z.object({ courseId: z.string().cuid() }).strict(), 'query'),
  async (req, res, next) => {
    try {
      const { courseId } = req.query as unknown as { courseId: string };
      const course = await prisma.course.findUnique({
        where: { id: courseId },
        select: { institutionId: true, department: { select: { facultyId: true } } },
      });
      if (!course) throw AppError.notFound('المقرر المحدد غير موجود');
      // Same tenant and faculty rules as PATCH /:id.
      if (req.user!.role !== Role.OWNER) {
        const callerInstitution = await resolveCallerInstitutionScope(
          req.user!.id,
          req.user!.institutionId,
        );
        if (!callerInstitution) throw institutionContextRequiredError();
        if (course.institutionId !== callerInstitution) {
          throw AppError.forbidden('هذا المقرر ينتمي إلى مؤسسة أخرى');
        }
        const scopeFacultyId = await getGovernanceScope(req.user!.id);
        if (scopeFacultyId && course.department?.facultyId !== scopeFacultyId) {
          throw AppError.forbidden('هذا المقرر خارج نطاق كليتك');
        }
      }
      // ponytail: newest 100, no paging; add a cursor when a course has more runs.
      const rows = await prisma.courseOffering.findMany({
        where: { courseId },
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        take: 100,
        select: {
          id: true,
          term: true,
          capacity: true,
          startsAt: true,
          endsAt: true,
          deliveryMode: true,
          runStatus: true,
          visibility: true,
          priceMillimes: true,
          teacher: { select: { firstName: true, lastName: true } },
          _count: { select: { enrollments: { where: { status: 'active' } }, applications: { where: { status: { in: ['PENDING', 'WAITLISTED'] } } } } },
        },
      });
      res.json({
        data: rows.map(({ teacher, _count, ...run }) => ({
          ...run,
          teacher: teacher ? `${teacher.firstName} ${teacher.lastName}` : null,
          enrolled: _count.enrollments,
          applications: _count.applications,
        })),
      });
    } catch (e) {
      next(e);
    }
  },
);

/**
 * A training provider's runs across all its courses, each with its attendance.
 * The rate is the learner's own rule (lib/risk): over sessions with a roll
 * call, a late mark counts half, an unmarked learner counts as absent and an
 * excused one is left out. Certificates are stricter: excused counts against.
 */
router.get(
  '/runs/report',
  requireRole(Role.ADMIN, Role.OWNER),
  validate(cursorPaginationSchema.extend({ limit: z.coerce.number().int().positive().max(50).default(20) }), 'query'),
  async (req, res, next) => {
    try {
      const { page, limit, cursor } = req.query as unknown as { page: number; limit: number; cursor?: string };
      const institutionId = await resolveCallerInstitutionScope(req.user!.id, req.user!.institutionId);
      if (!institutionId) throw institutionContextRequiredError();
      const institution = await prisma.institution.findUniqueOrThrow({
        where: { id: institutionId },
        select: { kind: { select: { code: true } } },
      });
      if (!issuesRunCertificates(institution.kind?.code)) {
        throw AppError.forbidden('تقرير الدفعات متاح لمزوّدي التدريب فقط');
      }
      const scopeFacultyId = await getGovernanceScope(req.user!.id);
      const where = {
        course: { institutionId, ...(scopeFacultyId ? { department: { facultyId: scopeFacultyId } } : {}) },
      };
      const [rows, total] = await Promise.all([
        prisma.courseOffering.findMany({
          where,
          ...pageWindow({ page, limit, cursor }),
          orderBy: [{ startsAt: { sort: 'desc', nulls: 'last' } }, { createdAt: 'desc' }, { id: 'asc' }],
          select: {
            id: true,
            term: true,
            capacity: true,
            startsAt: true,
            endsAt: true,
            deliveryMode: true,
            runStatus: true,
            course: { select: { id: true, code: true, name: true } },
            teacher: { select: { firstName: true, lastName: true } },
            enrollments: { where: { status: 'active' }, select: { studentId: true } },
            sessions: {
              where: { cancelledAt: null },
              select: { attendance: { select: { records: { select: { studentId: true, status: true } } } } },
            },
          },
        }),
        prisma.courseOffering.count({ where }),
      ]);
      const paged = pageResult(rows, { page, limit, cursor }, total);
      res.json({
        data: paged.rows.map(({ teacher, enrollments, sessions, ...run }) => {
          const enrolled = new Set(enrollments.map((e) => e.studentId));
          const rolls = sessions.flatMap((s) => (s.attendance ? [s.attendance] : []));
          const marks = { PRESENT: 0, LATE: 0, ABSENT: 0, EXCUSED: 0 };
          for (const roll of rolls) {
            for (const r of roll.records) if (enrolled.has(r.studentId)) marks[r.status] += 1;
          }
          const opportunities = enrolled.size * rolls.length;
          return {
            ...run,
            teacher: teacher ? `${teacher.firstName} ${teacher.lastName}` : null,
            enrolled: enrolled.size,
            sessions: sessions.length,
            rollsTaken: rolls.length,
            attendance: {
              present: marks.PRESENT,
              late: marks.LATE,
              absent: marks.ABSENT,
              excused: marks.EXCUSED,
              unmarked: opportunities - marks.PRESENT - marks.LATE - marks.ABSENT - marks.EXCUSED,
              ratePct: attendancePctFromSessions(
                Object.entries(marks).map(([status, count]) => ({ status: status as keyof typeof marks, count })),
                opportunities,
              ),
            },
          };
        }),
        meta: paged.meta,
      });
    } catch (e) {
      next(e);
    }
  },
);

router.get('/:id', async (req, res, next) => {
  try {
    const id = req.params.id!;
    await assertOfferingAccess(id, req.user!.id, req.user!.role);
    // r179 (phase-5): the ADMIN/QUALITY ownership bypass is
    // institution-pinned (404 for a foreign offering).
    await assertOfferingInCallerInstitution(id, req.user!, 'read');
    const offering = await prisma.courseOffering.findUnique({
      where: { id },
      include: {
        course: { include: { department: { include: { faculty: true } } } },
        teacher: { select: { id: true, firstName: true, lastName: true } },
        schedule: true,
      },
    });
    // assertOfferingAccess short-circuits for ADMIN/OWNER without an
    // existence check — a deleted/unknown id used to serialize as
    // `{ data: null }` instead of a 404 (audit P2-12).
    if (!offering) throw AppError.notFound('المقرّر المطلوب غير موجود');
    res.json({ data: offering });
  } catch (e) {
    next(e);
  }
});

// ─── Create offering ───
/**
 * POST /offerings — an ADMIN/OWNER creates a course offering. The
 * unique guard ([courseId, term, teacherId]) makes the create idempotent
 * per (course, term, teacher): a second identical POST returns 409 instead
 * of a duplicate row (the seed's upsert already relies on this key).
 *
 * The create runs in a transaction with its audit log so the offering and
 * its audit trail land together — the one unaudited admin write the
 * enrollments audit flagged (15-a P1-4).
 */
export const offeringCreateSchema = z
  .object({
    courseId: z.string().cuid(),
    teacherId: z.string().cuid(),
    term: z.string().trim().min(1).max(50),
    room: z.string().trim().max(200).nullable().optional(),
    capacity: z.number().int().positive().max(10000).default(40),
    ...runFieldsShape,
  })
  .strict();

router.post(
  '/',
  requireRole(Role.ADMIN, Role.OWNER),
  validate(offeringCreateSchema),
  async (req, res, next) => {
    try {
      const data = req.body;
      /* r179 (phase-5): the create is institution-scoped — an ADMIN
       * caller MUST hold a DB-verified institution context (403 without
       * one) and the COURSE must belong to it (the Course→institutionId
       * chain; 403 for a foreign course). OWNER creates in any
       * institution (global console). Either way the TEACHER must hold
       * an ACTIVE membership in the course's institution — offerings
       * never cross institutions through the teacher assignment. */
      const course = await prisma.course.findUnique({
        where: { id: data.courseId },
        select: { institutionId: true, department: { select: { facultyId: true } } },
      });
      if (!course) throw AppError.notFound('المقرر المحدد غير موجود');
      if (req.user!.role !== Role.OWNER) {
        const callerInstitution = await resolveCallerInstitutionScope(
          req.user!.id,
          req.user!.institutionId,
        );
        if (!callerInstitution) throw institutionContextRequiredError();
        if (course.institutionId !== callerInstitution) {
          throw AppError.forbidden('هذا المقرر ينتمي إلى مؤسسة أخرى');
        }
        const scopeFacultyId = await getGovernanceScope(req.user!.id);
        if (scopeFacultyId && course.department?.facultyId !== scopeFacultyId) {
          throw AppError.forbidden('هذا المقرر خارج نطاق كليتك');
        }
      }
      assertRunWindows(data);
      const teacherMembership = await prisma.membership.findFirst({
        where: {
          userId: data.teacherId,
          institutionId: course.institutionId,
          isActive: true,
          institution: { status: 'ACTIVE' },
        },
        select: { id: true, role: true },
      });
      if (!teacherMembership) {
        throw AppError.badRequest('الأستاذ المحدد ليس عضواً نشطاً في مؤسسة هذا المقرر');
      }
      const { offer } = await prisma.$transaction(async (tx) => {
        // r153j: a cuid-shaped id alone lets ANY user through the FK —
        // offerings are taught by TEACHERs. Same role-guard pattern as
        // the enrollments foreign-student check (TOP-11's sibling).
        const teacher = await tx.user.findUnique({
          where: { id: data.teacherId },
          select: { role: true },
        });
        if (!teacher || !mayTeachIn(teacher.role, course.institutionId, teacherMembership.role)) {
          throw AppError.badRequest('تُسند الشُّعب الدراسية إلى أعضاء هيئة التدريس فقط');
        }
        const existing = await tx.courseOffering.findFirst({
          where: {
            courseId: data.courseId,
            term: data.term,
            teacherId: data.teacherId,
          },
        });
        if (existing) {
          // ponytail: single-row guard — fine for campus-scale; a
          // contention-heavy create path would need a unique-index
          // catch instead of the pre-check.
          throw AppError.conflict('يوجد هذا المقرّر في نفس الفصل لنفس الأستاذ بالفعل');
        }
        const offer = await tx.courseOffering.create({
          data: {
            courseId: data.courseId,
            teacherId: data.teacherId,
            term: data.term,
            ...(data.room ? { room: data.room } : {}),
            capacity: data.capacity,
            startsAt: data.startsAt,
            endsAt: data.endsAt,
            registrationOpensAt: data.registrationOpensAt,
            registrationClosesAt: data.registrationClosesAt,
            deliveryMode: data.deliveryMode,
            visibility: data.visibility,
            runStatus: data.runStatus,
            priceMillimes: data.priceMillimes,
          },
        });
        await tx.auditLog.create({
          data: {
            userId: req.user!.id,
            institutionId: course.institutionId,
            action: 'OFFERING_CREATED',
            resourceType: 'CourseOffering',
            resourceId: offer.id,
            metadata: { courseId: data.courseId, term: data.term, teacherId: data.teacherId },
          },
        });
        return { offer };
      });
      res.status(201).json({ data: offer });
    } catch (e) {
      next(e);
    }
  },
);

// ─── Update course-run fields ───
export const offeringRunUpdateSchema = z
  // capacity stays out of runFieldsShape: there it would override create's default of 40.
  .object({ ...runFieldsShape, capacity: z.number().int().min(1).max(10000).optional() })
  .strict()
  .refine((body) => Object.keys(body).length > 0, { message: 'no fields to update' });

router.patch(
  '/:id',
  requireRole(Role.ADMIN, Role.OWNER),
  validate(offeringRunUpdateSchema),
  async (req, res, next) => {
    try {
      const data = req.body as z.infer<typeof offeringRunUpdateSchema>;
      const scopeFacultyId =
        req.user!.role === Role.OWNER ? null : await getGovernanceScope(req.user!.id);
      const callerInstitution =
        req.user!.role === Role.OWNER
          ? null
          : await resolveCallerInstitutionScope(req.user!.id, req.user!.institutionId);
      if (req.user!.role !== Role.OWNER && !callerInstitution) throw institutionContextRequiredError();
      const notices: { userIds: string[]; payload: ReturnType<typeof runCancelledPayload> }[] = [];
      const offering = await prisma.$transaction(async (tx) => {
        // Lock first: two half-window updates must not each pass alone.
        await tx.$queryRaw`SELECT 1 FROM "CourseOffering" WHERE id = ${req.params.id!} FOR UPDATE`;
        const existing = await tx.courseOffering.findUnique({
          where: { id: req.params.id! },
          include: {
            course: { select: { name: true, institutionId: true, department: { select: { facultyId: true } } } },
          },
        });
        if (!existing) throw AppError.notFound('المقرّر المطلوب غير موجود');
        if (callerInstitution && existing.course.institutionId !== callerInstitution) {
          throw AppError.forbidden('هذا المقرر ينتمي إلى مؤسسة أخرى');
        }
        if (scopeFacultyId && existing.course.department?.facultyId !== scopeFacultyId) {
          throw AppError.forbidden('هذا المقرر خارج نطاق كليتك');
        }
        const { course: _course, ...current } = existing;
        assertRunWindows({ ...current, ...data });
        // A session cannot be booked outside the run's dates, so the dates cannot move off one either.
        const outside = [
          ...(data.startsAt ? [{ startsAt: { lt: data.startsAt } }] : []),
          ...(data.endsAt ? [{ endsAt: { gt: data.endsAt } }] : []),
        ];
        if (outside.length > 0 && data.runStatus !== 'CANCELLED') {
          const stranded = await tx.courseSession.count({ where: { offeringId: existing.id, cancelledAt: null, OR: outside } });
          if (stranded > 0) throw AppError.conflict(`توجد جلسات خارج التاريخ الجديد (${stranded}) — ألغِها أولًا أو غيّر التاريخ`);
        }
        // Under the row lock, so no seat is taken between this count and the write.
        if (data.capacity !== undefined) {
          const taken = await tx.enrollment.count({ where: { offeringId: existing.id, status: 'active' } });
          if (data.capacity < taken) throw AppError.conflict(`السعة أقل من عدد المسجّلين (${taken})`);
        }
        const updated = await tx.courseOffering.update({ where: { id: existing.id }, data });
        const toFree = { offeringId: existing.id, cancelledAt: null, startsAt: { gt: new Date() }, attendance: null };
        // Read before they are cancelled: their trainers are told below.
        const booked =
          data.runStatus === 'CANCELLED'
            ? await tx.courseSession.findMany({ where: toFree, select: { trainerId: true } })
            : [];
        // A cancelled run frees its trainer and venues. Sessions already held stay as history.
        const cancelledSessions =
          data.runStatus === 'CANCELLED'
            ? await tx.courseSession.updateMany({
                where: toFree,
                data: { cancelledAt: new Date() },
              })
            : null;
        // Once, on the change itself: saving a cancelled run again tells nobody.
        if (data.runStatus === 'CANCELLED' && existing.runStatus !== 'CANCELLED') {
          const where = { offeringId: existing.id };
          const enrolled = await tx.enrollment.findMany({ where: { ...where, status: 'active' }, select: { studentId: true } });
          // Applications keep their place, so reopening the run restores the queue.
          const waiting = await tx.runApplication.findMany({
            where: { ...where, status: { in: ['PENDING', 'WAITLISTED'] }, studentId: { notIn: enrolled.map((e) => e.studentId) } },
            select: { studentId: true },
          });
          for (const [rows, isEnrolled] of [[enrolled, true], [waiting, false]] as const) {
            if (rows.length === 0) continue;
            const userIds = rows.map((r) => r.studentId);
            const payload = runCancelledPayload(existing.course.name, existing.id, isEnrolled);
            await tx.notification.createMany({ data: userIds.map((userId) => ({ userId, ...payload })) });
            notices.push({ userIds, payload });
          }
          const trainers = [...new Set([existing.teacherId, ...booked.map((b) => b.trainerId)])].filter((id) => id !== req.user!.id);
          if (trainers.length > 0) {
            const payload = { ...runCancelledPayload(existing.course.name, existing.id, false), link: '/teacher/attendance' };
            await tx.notification.createMany({ data: trainers.map((userId) => ({ userId, ...payload })) });
            notices.push({ userIds: trainers, payload });
          }
        }
        await tx.auditLog.create({
          data: {
            userId: req.user!.id,
            institutionId: existing.course.institutionId,
            action: 'OFFERING_UPDATED',
            resourceType: 'CourseOffering',
            resourceId: existing.id,
            metadata: { fields: Object.keys(data), ...(cancelledSessions ? { cancelledSessions: cancelledSessions.count } : {}) },
          },
        });
        return updated;
      });
      for (const n of notices) await fanOutPush(n.userIds, n.payload);
      res.json({ data: offering });
    } catch (e) {
      next(e);
    }
  },
);

// ─── Materials ───

/**
 * Prisma `BigInt` columns crash `res.json` (TypeError → 500), so every
 * material row must stringify `sizeBytes` before it crosses the wire
 * (audits 15-i P1-5 + 15-c hand-off: this file's GET used to ship the
 * raw BigInt, making the endpoint 500 whenever a material existed,
 * while the POST one route below already stringified). A string is
 * also exact beyond Number.MAX_SAFE_INTEGER and matches the platform's
 * materials wire format (`GET /offerings/:id/full` ships strings too).
 */
export function serializeMaterial<T extends { sizeBytes: bigint }>(
  material: T,
): Omit<T, 'sizeBytes'> & { sizeBytes: string } {
  return { ...material, sizeBytes: material.sizeBytes.toString() };
}

router.get('/:id/materials', async (req, res, next) => {
  try {
    await assertOfferingAccess(req.params.id!, req.user!.id, req.user!.role);
    // r179 (phase-5): the oversight bypass is institution-pinned.
    await assertOfferingInCallerInstitution(req.params.id!, req.user!, 'read');
    // Bounded read (audit P2-18): newest materials first, capped well
    // above a realistic per-offering material count.
    const rows = await prisma.material.findMany({
      where: { offeringId: req.params.id! },
      orderBy: { createdAt: 'desc' },
      take: 200,
      include: {
        uploader: { select: { id: true, firstName: true, lastName: true } },
      },
    });
    res.json({ data: rows.map(serializeMaterial) });
  } catch (e) {
    next(e);
  }
});

export const materialCreateSchema = z
  .object({
    name: z.string().trim().min(1).max(200),
    description: z.string().trim().max(2000).optional(),
    type: z.nativeEnum(MaterialType),
    sizeBytes: z.number().int().nonnegative().default(0),
    // r142 (T1a-02): .url() alone accepts javascript:/data: — guard to
    // the sanctioned-URL policy (https / files API / same-origin static).
    url: z.string().trim().max(500)
      .refine((s) => isSanctionedMediaUrl(s), {
        message: 'url must start with https:// or /api/v1/files/papers/ or be a safe same-origin path',
      }),
  })
  .strict();

router.post(
  '/:id/materials',
  requireRole(Role.TEACHER, Role.ADMIN, Role.OWNER),
  validate(materialCreateSchema),
  async (req, res, next) => {
    try {
      await assertOfferingAccess(req.params.id!, req.user!.id, req.user!.role);
      // r179 (phase-5): the oversight bypass is institution-pinned
      // (write mode — 403 for a foreign offering).
      await assertOfferingInCallerInstitution(req.params.id!, req.user!, 'write');
      const offeringId = req.params.id!;
      const run = await prisma.courseOffering.findUniqueOrThrow({
        where: { id: offeringId },
        select: { course: { select: { institutionId: true } } },
      });
      await assertMayNameFile(req.body.url, { institutionId: run.course.institutionId });
      // r323 B3.3 — the bell rides the SAME transaction as the material
      // row: a material that exists without its tell is the r165c
      // invisible-verdict failure class, one surface earlier.
      const offering = await prisma.courseOffering.findUnique({
        where: { id: offeringId },
        select: { course: { select: { code: true } } },
      });
      const materialPayload = materialCreatedPayload(offering?.course.code ?? '', req.body.name);
      const { row: created, recipientIds } = await prisma.$transaction(async (tx) => {
        const row = await tx.material.create({
          data: {
            ...req.body,
            // zod's `.default(0)` guarantees a number here — the old
            // `?? 0` fallback was dead code (audit P2-15).
            sizeBytes: BigInt(req.body.sizeBytes),
            offeringId,
            uploaderId: req.user!.id,
          },
        });
        const recipientIds = await notifyOfferingStudentsTx(tx, offeringId, materialPayload);
        return { row, recipientIds };
      });
      // R327 C3 — the push rides the COMMITTED material only. Best-effort.
      await fanOutPush(recipientIds, materialPayload);
      res.status(201).json({ data: serializeMaterial(created) });
    } catch (e) {
      next(e);
    }
  },
);

// ─── Materials: raw PDF upload (P3-BE real uploads) ────────────────

/**
 * Metadata rides the QUERY string because the request body IS the file
 * (a raw application/pdf buffer, not multipart). PDF is the only
 * type this route mints — the generic /:id/materials route stays for
 * other material types (VIDEO links etc.).
 */
export const materialFileQuerySchema = z
  .object({
    name: z.string().trim().min(1).max(200),
    description: z.string().trim().max(2000).optional(),
    type: z.literal('PDF'),
  })
  .strict();

/** 20 uploads / min / user (factory default) — uploads are the exact
 *  abuse-prone surface createRouteLimiter exists for. */
const materialUploadLimiter = createRouteLimiter({ limit: 20 });

/**
 * POST /offerings/:id/materials/file?name=…&description=…&type=PDF
 * — TEACHER/ADMIN/OWNER upload a real material PDF.
 *
 * Guards: role → zod query → institution gate (r179b: the offering
 * must sit inside the caller's VERIFIED institution for every
 * non-OWNER uploader) → assertOfferingAccess (the TEACHER-taught
 * check) → Buffer.isBuffer → size (413) → %PDF- magic bytes. The
 * Material row is created FIRST (its generated id is the storage key:
 * `materials/<id>.pdf`, url `/api/v1/files/materials/<id>.pdf`), then
 * the bytes are put; if the put fails the row is deleted and the
 * error rethrown — atomic-ish, so no row survives without its bytes
 * (and a row that somehow did would 404 on serve: stat finds nothing).
 */
router.post(
  '/:id/materials/file',
  requireRole(Role.TEACHER, Role.ADMIN, Role.OWNER),
  materialUploadLimiter,
  validate(materialFileQuerySchema, 'query'),
  express.raw({ type: 'application/pdf', limit: MAX_UPLOAD_PDF_BYTES }),
  async (req, res, next) => {
    try {
      const offeringId = req.params.id!;
      // r179b (phase-5): institution gate FIRST — ADMIN oversight is
      // institution-bound (no cross-institution byte drops), a TEACHER
      // additionally passes the teaches-this-offering check below, and
      // OWNER keeps the platform-wide bypass. Fails closed (403) for a
      // contextless institutional caller.
      await assertOfferingInstitutionForUpload(
        offeringId,
        req.user!.id,
        req.user!.role,
        req.user!.institutionId,
      );
      await assertOfferingAccess(offeringId, req.user!.id, req.user!.role);
      const body = req.body;
      if (!Buffer.isBuffer(body)) {
        throw AppError.badRequest('أرسل ملف PDF واحدًا بترميز application/pdf');
      }
      if (!isUploadSizeOk(body.length)) {
        throw new AppError(
          'PAYLOAD_TOO_LARGE',
          `حجم الملف يتجاوز الحد المسموح (${Math.round(MAX_UPLOAD_PDF_BYTES / (1024 * 1024))} ميجابايت)`,
          413,
        );
      }
      if (!isPdfMagicBytes(body)) {
        throw AppError.badRequest('الملف المرفق ليس ملف PDF صالحاً');
      }
      const q = req.query as unknown as z.infer<typeof materialFileQuerySchema>;
      const id = generateStorageId();
      const filename = `${id}.pdf`;
      const created = await prisma.material.create({
        data: {
          id,
          name: q.name,
          description: q.description,
          type: 'PDF',
          sizeBytes: BigInt(body.length),
          url: materialFilenameToServingPath(filename),
          offeringId,
          uploaderId: req.user!.id,
        },
      });
      try {
        await getStorage().put(buildStorageKey('materials', filename), body);
      } catch (err) {
        logger.error({ err, offeringId, id }, 'material PDF upload: storage put failed — removing the row');
        await prisma.material.delete({ where: { id } }).catch((cleanupErr) => {
          // Best-effort cleanup: an orphan row with no bytes is inert
          // (serving stats the missing object and 404s) — log and move on.
          logger.error({ cleanupErr, id }, 'material row cleanup after failed put failed too (inert orphan)');
        });
        throw AppError.internal('تعذّر حفظ الملف — حاول مرة أخرى');
      }
      // r323 B3.3 — the bytes are committed; the tell degrades honestly
      // (a failed bell must never 500 an upload that succeeded).
      const pdfOffering = await prisma.courseOffering.findUnique({
        where: { id: offeringId },
        select: { course: { select: { code: true } } },
      });
      await notifyOfferingStudents(offeringId, materialCreatedPayload(pdfOffering?.course.code ?? '', created.name));
      res.status(201).json({ data: serializeMaterial(created) });
    } catch (e) {
      next(e);
    }
  },
);

// ─── Assignments ───
router.get('/:id/assignments', async (req, res, next) => {
  try {
    await assertOfferingAccess(req.params.id!, req.user!.id, req.user!.role);
    // r179 (phase-5): the oversight bypass is institution-pinned.
    await assertOfferingInCallerInstitution(req.params.id!, req.user!, 'read');
    // Bounded read (audit P2-18): soonest-due first, capped well above
    // a realistic per-offering assignment count.
    const data = await prisma.assignment.findMany({
      where: { offeringId: req.params.id! },
      orderBy: { dueAt: 'asc' },
      take: 200,
    });
    res.json({ data });
  } catch (e) {
    next(e);
  }
});

export const assignmentCreateSchema = z
  .object({
    title: z.string().trim().min(2).max(200),
    description: z.string().trim().max(4000).optional(),
    type: z.nativeEnum(AssignmentType),
    dueAt: z.coerce.date(),
    weight: z.number().int().min(0).max(100).default(10),
    maxScore: z.number().int().positive().default(100),
  })
  .strict();

router.post(
  '/:id/assignments',
  requireRole(Role.TEACHER, Role.ADMIN, Role.OWNER),
  validate(assignmentCreateSchema),
  async (req, res, next) => {
    try {
      await assertOfferingAccess(req.params.id!, req.user!.id, req.user!.role);
      // r179 (phase-5): the oversight bypass is institution-pinned
      // (write mode).
      await assertOfferingInCallerInstitution(req.params.id!, req.user!, 'write');
      const offeringId = req.params.id!;
      // r323 B3.3 — the assignment tell rides the create transaction
      // (the due date rides the body — arabicDayMonthTime).
      const offering = await prisma.courseOffering.findUnique({
        where: { id: offeringId },
        select: { course: { select: { code: true } } },
      });
      const assignmentPayload = assignmentCreatedPayload(
        offering?.course.code ?? '',
        req.body.title,
        req.body.dueAt,
      );
      const { row: created, recipientIds } = await prisma.$transaction(async (tx) => {
        const row = await tx.assignment.create({
          data: { ...req.body, offeringId },
        });
        const recipientIds = await notifyOfferingStudentsTx(tx, offeringId, assignmentPayload);
        return { row, recipientIds };
      });
      // R327 C3 — the push rides the COMMITTED assignment only. Best-effort.
      await fanOutPush(recipientIds, assignmentPayload);
      res.status(201).json({ data: created });
    } catch (e) {
      next(e);
    }
  },
);

// ─── Grades ───
router.get('/:id/grades', async (req, res, next) => {
  try {
    await assertOfferingAccess(req.params.id!, req.user!.id, req.user!.role);
    // r179 (phase-5): the oversight bypass is institution-pinned.
    await assertOfferingInCallerInstitution(req.params.id!, req.user!, 'read');
    const where = {
      offeringId: req.params.id!,
      // Students may only see their own grades.
      ...(req.user!.role === Role.STUDENT ? { studentId: req.user!.id } : {}),
    };
    const data = await prisma.grade.findMany({
      where,
      include: { student: { select: { id: true, firstName: true, lastName: true } } },
      orderBy: { recordedAt: 'desc' },
      // Bounded read (audit P2-18): covers roster × the 6 GradeKind
      // values with margin; students are pre-filtered to their own rows.
      take: 500,
    });
    res.json({ data });
  } catch (e) {
    next(e);
  }
});

export const gradeItemSchema = z
  .object({
    studentId: z.string().cuid(),
    kind: z.nativeEnum(GradeKind),
    score: z.number().min(0).max(100),
    maxScore: z.number().int().positive().default(100),
    weight: z.number().int().min(0).max(100).default(10),
    feedback: z.string().trim().max(2000).optional(),
  })
  .superRefine((g, ctx) => {
    // Cross-field validation (audit P2-15): score must fit within
    // maxScore — `score: 90, maxScore: 50` used to store as 180%.
    if (g.score > g.maxScore) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['score'],
        message: `score (${g.score}) must not exceed maxScore (${g.maxScore})`,
      });
    }
  });

export const gradesUpsertSchema = z
  .object({
    grades: z.array(gradeItemSchema).min(1).max(200),
  })
  .strict();

/**
 * The requested studentIds that are NOT enrolled in the offering — the
 * foreign-student guard behind the grade upsert (audit 15-i TOP-11:
 * the guard existed but was unpinned; a regression here would let
 * grades be recorded for arbitrary users). Deduplicates the requested
 * list and keeps first-seen order.
 */
export function foreignStudentIds(
  requested: readonly string[],
  enrolled: readonly string[],
): string[] {
  const enrolledSet = new Set(enrolled);
  return Array.from(new Set(requested)).filter((id) => !enrolledSet.has(id));
}

router.post(
  '/:id/grades',
  requireRole(Role.TEACHER, Role.ADMIN, Role.OWNER),
  validate(gradesUpsertSchema),
  async (req, res, next) => {
    try {
      const offeringId = req.params.id!;
      await assertOfferingAccess(offeringId, req.user!.id, req.user!.role);
      // r179 (phase-5): the oversight bypass is institution-pinned
      // (write mode).
      await assertOfferingInCallerInstitution(offeringId, req.user!, 'write');
      const grades = req.body.grades as z.infer<typeof gradesUpsertSchema>['grades'];

      // Every studentId must be an enrolled student of this offering —
      // otherwise grades could be recorded for arbitrary users.
      const studentIds = Array.from(new Set(grades.map((g) => g.studentId)));
      const enrolled = await prisma.enrollment.findMany({
        where: { offeringId, studentId: { in: studentIds } },
        select: { studentId: true },
      });
      const foreign = foreignStudentIds(
        grades.map((g) => g.studentId),
        enrolled.map((e) => e.studentId),
      );
      if (foreign.length > 0) {
        throw AppError.badRequest('تحتوي الدرجات على طلاب غير مسجّلين في هذا المقرر');
      }

      const ops = grades.map((g) =>
        prisma.grade.upsert({
          where: { offeringId_studentId_kind: { offeringId, studentId: g.studentId, kind: g.kind } },
          create: { offeringId, ...g },
          // `feedback: g.feedback ?? null` — absent feedback now CLEARS
          // the stored value instead of silently keeping the previous
          // one (a full-payload upsert could never clear it, P2-15).
          update: { score: g.score, maxScore: g.maxScore, weight: g.weight, feedback: g.feedback ?? null },
        }),
      );
      const result = await prisma.$transaction(ops);
      res.status(201).json({ data: result });
    } catch (e) {
      next(e);
    }
  },
);

// ─── Attendance (read-only) ───
// The roll-call WRITE path is POST /teacher/offerings/:id/attendance
// (teacher.routes.ts) — the frontend's only caller (useResources.ts).
// The parallel upsert twin that used to live here was dead, carried a
// diverging schema (notes max 500 vs the live route's 300), and was a
// second attendance-day write surface to remember in every timezone
// fix — deleted (audit 15-h P2-8, wave 16-B7). With it gone this file
// writes no calendar-day values at all; the two live attendance
// writers (teacher.routes roll-call, learning.routes auto-attendance)
// both normalize their day keys through lib/dates.ts.
router.get('/:id/attendance', async (req, res, next) => {
  try {
    await assertOfferingAccess(req.params.id!, req.user!.id, req.user!.role);
    // r179 (phase-5): the oversight bypass is institution-pinned.
    await assertOfferingInCallerInstitution(req.params.id!, req.user!, 'read');
    // Bounded reads (audit P2-18): sessions newest-first (a term holds
    // far fewer than the cap); per-session records are bounded by the
    // roster size, and the explicit orderBy keeps the take deterministic
    // (take without orderBy yields an arbitrary subset).
    const sessions = await prisma.attendanceSession.findMany({
      // A student's ledger lists only the sessions that count for them.
      where: {
        offeringId: req.params.id!,
        ...(req.user!.role === Role.STUDENT ? sessionsCountingFor(req.user!.id) : {}),
      },
      include: {
        records: {
          ...(req.user!.role === Role.STUDENT ? { where: { studentId: req.user!.id } } : {}),
          take: 500,
          orderBy: { studentId: 'asc' },
          include: { student: { select: { id: true, firstName: true, lastName: true } } },
        },
      },
      orderBy: { date: 'desc' },
      take: 200,
    });
    res.json({ data: sessions });
  } catch (e) {
    next(e);
  }
});

export default router;
