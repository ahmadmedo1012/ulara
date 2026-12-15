import { Router } from 'express';
import { Role } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '../../db.js';
import { logger } from '../../logger.js';
import { AppError } from '../../lib/errors.js';
import { authMiddleware } from '../middleware/auth.js';
import { requireRole } from '../middleware/requireRole.js';
import { validate } from '../validate.js';
import { getEffectiveCapabilities, assertOfferingAccess, assertOwnsOffering } from '../../lib/permissions.js';
import {
  assertOfferingInCallerInstitution,
  institutionContextRequiredError,
  resolveCallerInstitutionScope,
} from '../../lib/profile-scoping.js';
import { HTTPS_URL_PATTERN } from '../../lib/sanctioned-url.js';
import { utcDayStart } from '../../lib/dates.js';
// r323 B3.3 — a scheduled session tells its roster (degraded fire: the
// schedule's two honest writes are already committed by the time this runs).
import { liveScheduledPayload } from '../../modules/notifications/core.js';
import { notifyOfferingStudents } from '../../modules/notifications/fire.js';
import {
  canJoin,
  defaultJoinUrlFor,
  liveTransitionConflictMessage,
  mergeLiveFirst,
  nextLiveSessionStatus,
  type LiveStatus,
} from '../../modules/live/core.js';

/**
 * r323 B2.4 — live sessions & webinars (Jitsi default).
 *
 * The LiveSession model existed; it had NO routes while the frontend
 * (hooks/resources/live.ts + TeacherLivePage + student LivePage) was
 * already wired to this contract — this router IS that contract:
 *
 *   GET  /live/sessions                 — the CALLER's list: students see
 *                                         their active enrollments' sessions,
 *                                         teachers see their own (the
 *                                         CURRICULUM_EDIT_ANY bypass sees all)
 *   POST /live/sessions                 — teacher schedules; a pasted joinUrl
 *                                         wins, else the Jitsi room is
 *                                         generated (meet.jit.si default,
 *                                         the owner's brief)
 *   POST /live/sessions/:id/lifecycle   — teacher: {action: START|END|
 *                                         CANCEL} (+ optional recordingUrl
 *                                         attach once ENDED)
 *   POST /live/sessions/:id/join        — student join hook: opens 10 min
 *                                         early, records attendance ONCE
 *                                         (the composite unique makes a
 *                                         second join a no-op) — rides the
 *                                         EXISTING AttendanceSession/Record
 *                                         tables so the registrar's reports
 *                                         see live joins as PRESENT rows
 *
 * Mounted at /api/v1 (see app.ts).
 */

const router = Router();

/** A meeting/recording link is rendered as an <a href>: zod's `.url()`
 * accepts `javascript:`/`data:` (r142 T1a-02), so the scheme is pinned
 * here to https only. */
const sessionUrlSchema = z
  .string()
  .trim()
  .url()
  .max(500)
  .refine((v) => HTTPS_URL_PATTERN.test(v), { message: 'يجب أن يبدأ الرابط بـ https://' });

const createSessionBody = z
  .object({
    offeringId: z.string().min(6),
    title: z.string().trim().min(2).max(200),
    description: z.string().trim().max(2000).optional(),
    topic: z.string().trim().max(200).optional(),
    scheduledAt: z.coerce.date(),
    joinUrl: sessionUrlSchema.optional(),
  })
  .strict();

const lifecycleBody = z
  .object({
    action: z.enum(['START', 'END', 'CANCEL']),
    recordingUrl: sessionUrlSchema.optional(),
  })
  .strict();

// "Starts now" must survive client clock skew and the datetime picker's
// minute resolution; anything further in the past is a mistyped date.
const SCHEDULED_AT_PAST_GRACE_MS = 5 * 60 * 1000;

const sessionInclude = {
  offering: { select: { id: true, course: { select: { name: true, code: true, iconEmoji: true, themeColor: true } } } },
  teacher: { select: { firstName: true, lastName: true, avatarInitials: true, avatarColor: true } },
} as const;

function serialize(s: {
  id: string; offeringId: string; teacherId: string; title: string;
  description: string | null; topic: string | null; scheduledAt: Date;
  startedAt: Date | null; endedAt: Date | null; status: LiveStatus;
  joinUrl: string | null; recordingUrl: string | null;
}) {
  return {
    ...s,
    scheduledAt: s.scheduledAt.toISOString(),
    startedAt: s.startedAt?.toISOString() ?? null,
    endedAt: s.endedAt?.toISOString() ?? null,
  };
}

/** Offering ownership + institution pin for the lifecycle write. Both
 * guards are needed: `assertOwnsOffering` carries the ADMIN/QUALITY
 * ownership bypass, and the institution pin keeps that bypass inside the
 * caller's own institution (r179 phase-5). */
async function assertOffersOwnership(offeringId: string, req: { user?: { id: string; role: Role; institutionId: string | null } }) {
  await assertOwnsOffering(offeringId, req.user!.id, req.user!.role, req.user!.institutionId);
  await assertOfferingInCallerInstitution(offeringId, req.user!, 'write');
}

/** The caller-scoped where: students → their ACTIVE enrollments;
 * teachers → their own offerings; CURRICULUM_EDIT_ANY → caller's verified
 * institution (or all for platform OWNER). */
async function callerSessionWhere(userId: string, role: Role, institutionId: string | null) {
  if (role === Role.STUDENT) {
    return {
      offering: { enrollments: { some: { studentId: userId, status: 'active' as const } } },
    } as const;
  }
  const caps = await getEffectiveCapabilities(userId, role, institutionId);
  if (caps.has('CURRICULUM_EDIT_ANY')) {
    if (role === Role.OWNER) return {} as const;
    const callerInstitution = await resolveCallerInstitutionScope(userId, institutionId);
    if (!callerInstitution) throw institutionContextRequiredError();
    return { offering: { course: { institutionId: callerInstitution } } } as const;
  }
  return { teacherId: userId } as const;
}

router.get('/live/sessions', authMiddleware, async (req, res, next) => {
  try {
    const where = await callerSessionWhere(req.user!.id, req.user!.role, req.user!.institutionId);
    // Two buckets, LIVE first. One `take: 100, orderBy scheduledAt desc`
    // query could hide a running session behind 100 newer scheduled rows;
    // the bucket is separate and merged ahead of the recency window.
    const [live, recent] = await Promise.all([
      prisma.liveSession.findMany({
        where: { ...where, status: 'LIVE' },
        orderBy: { scheduledAt: 'asc' },
        include: sessionInclude,
        take: 50,
      }),
      prisma.liveSession.findMany({
        where: { ...where, status: { not: 'LIVE' } },
        orderBy: { scheduledAt: 'desc' },
        include: sessionInclude,
        take: 100,
      }),
    ]);
    res.json({ data: mergeLiveFirst(live, recent).map(serialize) });
  } catch (e) { next(e); }
});

router.post(
  '/live/sessions',
  authMiddleware,
  requireRole(Role.TEACHER, Role.ADMIN, Role.OWNER),
  validate(createSessionBody),
  async (req, res, next) => {
    try {
      const body = req.body as z.infer<typeof createSessionBody>;
      await assertOwnsOffering(body.offeringId, req.user!.id, req.user!.role, req.user!.institutionId);
      // The ADMIN/QUALITY ownership bypass is institution-pinned: a
      // foreign institution's offering must never accept this write.
      await assertOfferingInCallerInstitution(body.offeringId, req.user!, 'write');
      if (body.scheduledAt.getTime() < Date.now() - SCHEDULED_AT_PAST_GRACE_MS) {
        throw AppError.badRequest('موعد الجلسة لا يمكن أن يكون في الماضي');
      }

      const created = await prisma.liveSession.create({
        data: {
          offeringId: body.offeringId,
          teacherId: req.user!.id,
          title: body.title,
          description: body.description ?? null,
          topic: body.topic ?? null,
          scheduledAt: body.scheduledAt,
          joinUrl: body.joinUrl ?? null,
          status: 'SCHEDULED',
        },
        include: sessionInclude,
      });
      // the Jitsi default — one honest backfill write when the teacher
      // didn't paste an external provider link.
      const session = body.joinUrl
        ? created
        : await prisma.liveSession.update({
            where: { id: created.id },
            data: { joinUrl: defaultJoinUrlFor(created.id) },
            include: sessionInclude,
          });
      logger.info({ sessionId: session.id, offeringId: body.offeringId, userId: req.user!.id }, 'live: scheduled');
      // r323 B3.3 — the roster hears about it (the Jitsi backfill write
      // already landed; the bell degrades, the schedule never 500s).
      await notifyOfferingStudents(body.offeringId, liveScheduledPayload(session.title, body.scheduledAt));
      res.status(201).json({ data: serialize(session) });
    } catch (e) { next(e); }
  },
);

router.post(
  '/live/sessions/:id/lifecycle',
  authMiddleware,
  requireRole(Role.TEACHER, Role.ADMIN, Role.OWNER),
  validate(lifecycleBody),
  async (req, res, next) => {
    try {
      const id = req.params.id!;
      const body = req.body as z.infer<typeof lifecycleBody>;
      const session = await prisma.liveSession.findUnique({ where: { id } });
      if (!session) throw AppError.notFound('الحصة المباشرة غير موجودة');
      await assertOffersOwnership(session.offeringId, req);

      // the post-session recording attach rides the same endpoint
      if (body.recordingUrl !== undefined) {
        if (session.status !== 'ENDED') {
          throw AppError.conflict('يرتبط رابط التسجيل بحصة منتهية.');
        }
        const updated = await prisma.liveSession.update({
          where: { id }, data: { recordingUrl: body.recordingUrl }, include: sessionInclude,
        });
        return res.json({ data: serialize(updated) });
      }

      const from = session.status as LiveStatus;
      const target = nextLiveSessionStatus(from, body.action);
      if (!target) throw AppError.conflict(liveTransitionConflictMessage(from, body.action));

      // Conditional claim: the flip only applies while the row is still in
      // the status we read, so a concurrent lifecycle action loses the race
      // and 409s instead of double-flipping (a START landing after CANCEL
      // used to resurrect a cancelled session).
      const claim = await prisma.liveSession.updateMany({
        where: { id, status: from },
        data: {
          status: target,
          ...(body.action === 'START' ? { startedAt: session.startedAt ?? new Date() } : {}),
          ...(body.action === 'END' ? { endedAt: new Date() } : {}),
        },
      });
      if (claim.count === 0) {
        throw AppError.conflict('تغيّرت حالة الجلسة — حدّث الصفحة ثم أعد المحاولة');
      }
      const updated = await prisma.liveSession.findUnique({ where: { id }, include: sessionInclude });
      if (!updated) throw AppError.notFound('الحصة المباشرة غير موجودة');
      logger.info({ sessionId: id, from, to: target }, 'live: lifecycle');
      return res.json({ data: serialize(updated) });
    } catch (e) { next(e); }
  },
);

router.post('/live/sessions/:id/join', authMiddleware, async (req, res, next) => {
  try {
    const id = req.params.id!;
    const session = await prisma.liveSession.findUnique({ where: { id } });
    if (!session) throw AppError.notFound('الحصة المباشرة غير موجودة');
    await assertOfferingAccess(session.offeringId, req.user!.id, req.user!.role);
    await assertOfferingInCallerInstitution(session.offeringId, req.user!, 'read');

    const verdict = canJoin(session.status as LiveStatus, session.scheduledAt);
    if (!verdict.ok) throw AppError.conflict(verdict.reason!);

    // attendance auto-record — the UTC day-bucket convention (lib/dates.ts,
    // audit 15-h P1-1) keeps the join in the SAME AttendanceSession the
    // registrar's manual rolls and the watch-event auto-attendance use.
    const att = await prisma.attendanceSession.upsert({
      where: { offeringId_date: { offeringId: session.offeringId, date: utcDayStart(new Date()) } },
      create: { offeringId: session.offeringId, date: utcDayStart(new Date()), topic: `حصة مباشرة — ${session.title}` },
      update: {},
    });
    await prisma.attendanceRecord.upsert({
      where: { sessionId_studentId: { sessionId: att.id, studentId: req.user!.id } },
      create: { sessionId: att.id, studentId: req.user!.id, status: 'PRESENT', notes: 'انضمام تلقائي — حصة مباشرة' },
      update: {}, // never overwrite a teacher's manual mark
    });

    res.json({ data: { session: serialize(session), attendanceRecorded: true } });
  } catch (e) { next(e); }
});

export default router;
