/**
 * Completion and certificates of attendance for a provider's course run,
 * mounted at /offerings ahead of the offerings router.
 */
import { randomBytes } from 'node:crypto';
import { Router } from 'express';
import { Role, type Prisma } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '../../db.js';
import { authMiddleware } from '../middleware/auth.js';
import { requireRole } from '../middleware/requireRole.js';
import { validate } from '../validate.js';
import { AppError } from '../../lib/errors.js';
import { issuesRunCertificates } from '../../lib/institution-capabilities.js';
import { attendancePct } from '../../lib/risk.js';
import { runCertificatePayload } from '../../modules/notifications/core.js';
import { fanOutPush } from '../../modules/notifications/push.js';
import { editableOffering } from './course-sessions.routes.js';

const ruleSchema = z.object({ minAttendancePct: z.number().int().min(1).max(100) }).strict();
const issueSchema = z.object({ studentIds: z.array(z.string().cuid()).min(1).max(500) }).strict();
const revokeSchema = z.object({ reason: z.string().trim().min(3).max(500) }).strict();

// No 0/O or 1/I/L: the code is read off paper.
const ALPHABET = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';
export const certificateCode = () => Array.from(randomBytes(16), (b) => ALPHABET[b % ALPHABET.length]).join('');

/** The run, for an admin of the provider that owns it. */
async function certifiableRun(offeringId: string, user: { id: string; role: Role; institutionId: string | null }) {
  const offering = await editableOffering(offeringId, user);
  const institution = await prisma.institution.findUniqueOrThrow({
    where: { id: offering.course.institutionId },
    select: { id: true, name: true, kind: { select: { code: true } } },
  });
  if (!issuesRunCertificates(institution.kind?.code)) {
    throw AppError.forbidden('شهادات الحضور متاحة لمزوّدي التدريب فقط');
  }
  return { offering, institution };
}

const currentLicence = (institutionId: string): Prisma.OperationalLicenseWhereInput => ({
  institutionId,
  status: { in: ['ACTIVE', 'RENEWED'] },
  OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }],
});

/** VERIFIED means the platform owner checked a licence that is still current. */
async function licenceStateOf(db: Prisma.TransactionClient, institutionId: string): Promise<'VERIFIED' | 'DECLARED' | 'NONE'> {
  const current = await db.operationalLicense.findMany({
    where: currentLicence(institutionId),
    select: { verifiedAt: true },
  });
  if (current.some((l) => l.verifiedAt)) return 'VERIFIED';
  return current.length ? 'DECLARED' : 'NONE';
}

/** Holds the provider and its licences still while issuing, then checks both. */
async function assertMayIssue(tx: Prisma.TransactionClient, institutionId: string) {
  const [institution] = await tx.$queryRaw<{ status: string }[]>`
    SELECT status::text AS status FROM "Institution" WHERE id = ${institutionId} FOR SHARE`;
  if (institution?.status !== 'ACTIVE') throw AppError.conflict('الجهة غير مفعّلة، فلا تُصدر شهادات');
  await tx.$queryRaw`SELECT 1 FROM "OperationalLicense" WHERE "institutionId" = ${institutionId} FOR SHARE`;
  if ((await licenceStateOf(tx, institutionId)) !== 'VERIFIED') {
    throw AppError.conflict('لا تُصدر الشهادات قبل أن تتحقّق ULARA من ترخيص ساري للجهة');
  }
}

/** Where each enrolled student stands, and why nothing can be issued yet if so. */
async function standingOf(db: Prisma.TransactionClient, offeringId: string) {
  const run = await db.courseOffering.findUniqueOrThrow({
    where: { id: offeringId },
    select: {
      runStatus: true,
      startsAt: true,
      endsAt: true,
      minAttendancePct: true,
      course: { select: { name: true } },
    },
  });
  const [sessions, enrollments, certificates] = await Promise.all([
    db.courseSession.findMany({
      where: { offeringId, cancelledAt: null },
      select: { endsAt: true, attendance: { select: { records: { select: { studentId: true, status: true } } } } },
    }),
    db.enrollment.findMany({
      where: { offeringId, status: 'active' },
      select: { studentId: true, student: { select: { firstName: true, lastName: true } } },
      orderBy: [{ student: { firstName: 'asc' } }, { studentId: 'asc' }],
    }),
    db.runCertificate.findMany({
      where: { offeringId, revokedAt: null },
      select: { id: true, studentId: true, code: true, issuedAt: true, holderName: true, attendancePct: true },
    }),
  ]);

  let blocker: string | null = null;
  if (run.runStatus === 'CANCELLED' || run.runStatus === 'DRAFT') blocker = 'الدفعة مسودة أو ملغاة';
  else if (sessions.length === 0) blocker = 'لا توجد جلسات في هذه الدفعة';
  else if (sessions.some((s) => s.endsAt > new Date())) blocker = 'لم تنته جلسات الدفعة بعد';
  // More sessions may still be added until the run's own end date.
  else if (run.endsAt && run.endsAt > new Date()) blocker = 'لم تنته مدّة الدفعة بعد';
  else if (sessions.some((s) => !s.attendance)) blocker = 'هناك جلسات لم يُسجَّل حضورها';
  else if (run.minAttendancePct === null) blocker = 'حدّد نسبة الحضور المطلوبة أولًا';

  const issued = new Map(certificates.map(({ holderName: _name, attendancePct: _pct, ...ref }) => [ref.studentId, ref]));
  const students = enrollments.map((e) => {
    const marks = sessions.flatMap((s) => s.attendance?.records.filter((r) => r.studentId === e.studentId) ?? []);
    // A certificate states what was attended: a missing mark or an excused
    // absence counts against it, unlike the teaching dashboards.
    const pct = attendancePct(
      marks.map((m) => (m.status === 'EXCUSED' ? 'ABSENT' : m.status)),
      sessions.length,
    );
    return {
      studentId: e.studentId,
      name: `${e.student.firstName} ${e.student.lastName}`,
      attendancePct: pct,
      eligible: !blocker && pct >= run.minAttendancePct!,
      certificate: issued.get(e.studentId) ?? null,
    };
  });
  // Someone removed from the run keeps their certificate, so it stays listed and revocable.
  const enrolled = new Set(enrollments.map((e) => e.studentId));
  for (const c of certificates) {
    if (enrolled.has(c.studentId)) continue;
    students.push({
      studentId: c.studentId,
      name: c.holderName,
      attendancePct: c.attendancePct,
      eligible: false,
      certificate: issued.get(c.studentId)!,
    });
  }
  return { run, sessionCount: sessions.length, blocker, students };
}

const lockRun = (tx: Prisma.TransactionClient, offeringId: string) =>
  tx.$queryRaw`SELECT 1 FROM "CourseOffering" WHERE id = ${offeringId} FOR UPDATE`;

const router = Router();

router.get('/:id/completion', authMiddleware, requireRole(Role.ADMIN, Role.OWNER), async (req, res, next) => {
  try {
    const offeringId = req.params.id!;
    const { institution } = await certifiableRun(offeringId, req.user!);
    const [{ run, sessionCount, blocker, students }, licence] = await Promise.all([
      standingOf(prisma, offeringId),
      licenceStateOf(prisma, institution.id),
    ]);
    res.json({ data: { minAttendancePct: run.minAttendancePct, sessionCount, blocker, licence, students } });
  } catch (e) { next(e); }
});

router.put('/:id/completion-rule', authMiddleware, requireRole(Role.ADMIN, Role.OWNER), validate(ruleSchema), async (req, res, next) => {
  try {
    const offeringId = req.params.id!;
    const { institution } = await certifiableRun(offeringId, req.user!);
    const { minAttendancePct } = req.body as z.infer<typeof ruleSchema>;
    await prisma.$transaction(async (tx) => {
      await lockRun(tx, offeringId);
      // One batch, one rule: changing it after issuing would treat classmates differently.
      if (await tx.runCertificate.count({ where: { offeringId, revokedAt: null } })) {
        throw AppError.conflict('صدرت شهادات لهذه الدفعة — لا يمكن تغيير الشرط');
      }
      await tx.courseOffering.update({ where: { id: offeringId }, data: { minAttendancePct } });
      await tx.auditLog.create({
        data: {
          userId: req.user!.id,
          institutionId: institution.id,
          action: 'RUN_COMPLETION_RULE_SET',
          resourceType: 'CourseOffering',
          resourceId: offeringId,
          metadata: { minAttendancePct },
        },
      });
    });
    res.json({ data: { minAttendancePct } });
  } catch (e) { next(e); }
});

router.post('/:id/certificates', authMiddleware, requireRole(Role.ADMIN, Role.OWNER), validate(issueSchema), async (req, res, next) => {
  try {
    const offeringId = req.params.id!;
    const { institution } = await certifiableRun(offeringId, req.user!);
    const wanted = [...new Set((req.body as z.infer<typeof issueSchema>).studentIds)];
    const created = await prisma.$transaction(async (tx) => {
      // Run first: a session being added or a second issue waits for this one.
      await lockRun(tx, offeringId);
      await assertMayIssue(tx, institution.id);
      const { run, sessionCount, blocker, students } = await standingOf(tx, offeringId);
      if (blocker) throw AppError.conflict(blocker);
      const byId = new Map(students.map((s) => [s.studentId, s]));
      if (wanted.some((id) => !byId.get(id)?.eligible)) {
        throw AppError.conflict('بعض المتدرّبين لا يستوفون شرط الحضور أو غير مسجّلين');
      }
      const [licenses, accreditations] = await Promise.all([
        tx.operationalLicense.findMany({
          where: { institutionId: institution.id },
          select: { kind: true, status: true, licenseNumber: true, expiresAt: true, authorityId: true, verifiedAt: true },
        }),
        tx.externalAccreditation.findMany({
          where: { institutionId: institution.id },
          select: { type: true, status: true, effectiveTo: true, authorityId: true },
        }),
      ]);
      const standing = JSON.parse(JSON.stringify({ licenses, accreditations })) as Prisma.InputJsonValue;
      const rows = [];
      for (const studentId of wanted) {
        const student = byId.get(studentId)!;
        if (student.certificate) continue;
        const row = await tx.runCertificate.create({
          data: {
            code: certificateCode(),
            institutionId: institution.id,
            offeringId,
            studentId,
            holderName: student.name,
            courseName: run.course.name,
            institutionName: institution.name,
            runStartsAt: run.startsAt,
            runEndsAt: run.endsAt,
            attendancePct: student.attendancePct,
            minAttendancePct: run.minAttendancePct!,
            sessionCount,
            standing,
            issuedById: req.user!.id,
          },
          select: { id: true, studentId: true, code: true, issuedAt: true },
        });
        await tx.auditLog.create({
          data: {
            userId: req.user!.id,
            institutionId: institution.id,
            action: 'RUN_CERTIFICATE_ISSUED',
            resourceType: 'RunCertificate',
            resourceId: row.id,
            metadata: { offeringId, studentId },
          },
        });
        rows.push(row);
      }
      const notice = rows.length ? runCertificatePayload(run.course.name, false) : null;
      if (notice) await tx.notification.createMany({ data: rows.map((r) => ({ userId: r.studentId, ...notice })) });
      return { rows, notice };
    }, { timeout: 30_000 });
    if (created.notice) await fanOutPush(created.rows.map((r) => r.studentId), created.notice);
    res.status(201).json({ data: created.rows });
  } catch (e) { next(e); }
});

router.post('/:id/certificates/:certificateId/revoke', authMiddleware, requireRole(Role.ADMIN, Role.OWNER), validate(revokeSchema), async (req, res, next) => {
  try {
    const { id: offeringId, certificateId } = req.params as { id: string; certificateId: string };
    const { institution } = await certifiableRun(offeringId, req.user!);
    const { reason } = req.body as z.infer<typeof revokeSchema>;
    const notice = await prisma.$transaction(async (tx) => {
      const changed = await tx.runCertificate.updateMany({
        where: { id: certificateId, offeringId, revokedAt: null },
        data: { revokedAt: new Date(), revokedById: req.user!.id, revokeReason: reason },
      });
      if (!changed.count) throw AppError.notFound('لا توجد شهادة سارية بهذا المعرّف');
      await tx.auditLog.create({
        data: {
          userId: req.user!.id,
          institutionId: institution.id,
          action: 'RUN_CERTIFICATE_REVOKED',
          resourceType: 'RunCertificate',
          resourceId: certificateId,
          metadata: { offeringId, reason },
        },
      });
      const holder = await tx.runCertificate.findUniqueOrThrow({
        where: { id: certificateId },
        select: { studentId: true, courseName: true },
      });
      const payload = runCertificatePayload(holder.courseName, true);
      await tx.notification.create({ data: { userId: holder.studentId, ...payload } });
      return { userId: holder.studentId, payload };
    });
    await fanOutPush([notice.userId], notice.payload);
    res.json({ data: { id: certificateId } });
  } catch (e) { next(e); }
});

export default router;
