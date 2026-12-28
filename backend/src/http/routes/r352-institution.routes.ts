/**
 * r352 — institution classification surfaces.
 *
 * Mounted at '/api/v1' (see app.ts — BEFORE the authed broad-mount
 * routers, next to institution.routes.ts; no path collisions with it:
 * this router declares /institutions/me/profile and
 * /owner/institutions/:id/classification only):
 *   GET   /institutions/me/profile     — institution context
 *   PATCH /owner/institutions/:id/classification — OWNER
 */
import { Router } from 'express';
import { Role } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '../../db.js';
import { authMiddleware } from '../middleware/auth.js';
import { requireRole } from '../middleware/requireRole.js';
import { requireInstitution } from '../middleware/institution.js';
import { validate } from '../validate.js';
import { AppError } from '../../lib/errors.js';
import { institutionClassificationSchema } from '../../modules/r352/dto.js';

const router = Router();

// ── GET /institutions/me/profile — the caller's institution, classified ──
router.get('/institutions/me/profile', authMiddleware, requireInstitution, async (req, res, next) => {
  try {
    const institution = await prisma.institution.findUnique({
      where: { id: req.institution!.id },
      select: {
        id: true, name: true, nameEn: true, slug: true, status: true,
        sector: true, ownership: true,
        establishmentDecisionNumber: true, establishmentDecisionDate: true,
        parentInstitutionId: true, createdAt: true, updatedAt: true,
        kind: { select: { id: true, code: true, nameAr: true, nameEn: true, sector: true } },
        supervisingAuthority: { select: { id: true, code: true, nameAr: true, nameEn: true } },
        parentInstitution: { select: { id: true, name: true, slug: true } },
      },
    });
    res.json({ data: { institution } });
  } catch (e) {
    next(e);
  }
});

// ── Licence check — OWNER ─────────────────────────────────────────
// Institution staff record licences; only the platform owner marks one checked.
router.get('/owner/institutions/:id/licenses', authMiddleware, requireRole(Role.OWNER), async (req, res, next) => {
  try {
    const data = await prisma.operationalLicense.findMany({
      where: { institutionId: req.params.id! },
      select: {
        id: true, kind: true, licenseNumber: true, status: true, issuedAt: true, expiresAt: true,
        documentRef: true, verifiedAt: true, updatedAt: true, authority: { select: { nameAr: true } },
      },
      orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
      take: 50,
    });
    res.json({ data });
  } catch (e) { next(e); }
});

// `seenUpdatedAt` is the record the owner looked at: an edit in between wins.
const verificationSchema = z.object({ verified: z.boolean(), seenUpdatedAt: z.coerce.date() }).strict();

router.post('/owner/licenses/:id/verification', authMiddleware, requireRole(Role.OWNER), validate(verificationSchema), async (req, res, next) => {
  try {
    const { verified, seenUpdatedAt } = req.body as z.infer<typeof verificationSchema>;
    const license = await prisma.operationalLicense.findUnique({
      where: { id: req.params.id! },
      select: { id: true, institutionId: true, status: true, expiresAt: true },
    });
    if (!license) throw AppError.notFound('سجل الترخيص المطلوب غير موجود');
    const current = ['ACTIVE', 'RENEWED'].includes(license.status) && (!license.expiresAt || license.expiresAt > new Date());
    if (verified && !current) throw AppError.conflict('لا يُتحقَّق إلا من ترخيص ساري');
    await prisma.$transaction(async (tx) => {
      const changed = await tx.operationalLicense.updateMany({
        where: { id: license.id, updatedAt: seenUpdatedAt },
        data: { verifiedAt: verified ? new Date() : null, verifiedById: verified ? req.user!.id : null },
      });
      if (!changed.count) throw AppError.conflict('تغيّر سجل الترخيص — راجعه ثم أعد المحاولة');
      await tx.auditLog.create({
        data: {
          userId: req.user!.id,
          institutionId: license.institutionId,
          action: verified ? 'LICENSE_VERIFIED' : 'LICENSE_VERIFICATION_REMOVED',
          resourceType: 'OperationalLicense',
          resourceId: license.id,
        },
      });
    });
    res.json({ data: { id: license.id, verified } });
  } catch (e) { next(e); }
});

// ── PATCH /owner/institutions/:id/classification — OWNER ──────────
router.patch(
  '/owner/institutions/:id/classification',
  authMiddleware,
  requireRole(Role.OWNER),
  validate(institutionClassificationSchema),
  async (req, res, next) => {
    try {
      const { id } = req.params;
      const input = req.body as z.infer<typeof institutionClassificationSchema>;
      const existing = await prisma.institution.findUnique({
        where: { id },
        select: { id: true, sector: true, kindId: true, parentInstitutionId: true },
      });
      if (!existing) throw AppError.notFound('المؤسسة غير موجودة');

      let kindId: string | null | undefined;
      if (input.kindCode !== undefined) {
        if (input.kindCode === null) kindId = null;
        else {
          const kind = await prisma.institutionType.findUnique({
            where: { code: input.kindCode },
            select: { id: true, sector: true },
          });
          if (!kind) throw AppError.notFound('نوع المؤسسة المحدد غير موجود في الكتالوج');
          kindId = kind.id;
        }
      }
      // Kind ↔ sector consistency: the NEW kind's sector must match the
      // NEW sector (or the existing one when sector is not being changed).
      const effectiveSector: string | undefined =
        input.sector ?? (kindId !== undefined ? undefined : (existing.sector ?? undefined));
      if (kindId !== undefined && kindId !== null) {
        const kind = await prisma.institutionType.findUnique({
          where: { id: kindId },
          select: { sector: true },
        });
        const sectorForCheck: string | null = input.sector ?? existing.sector;
        if (kind && sectorForCheck && kind.sector !== sectorForCheck) {
          throw new AppError(
            'INSTITUTION_KIND_SECTOR_MISMATCH',
            'نوع المؤسسة المحدد لا ينتمي إلى القطاع المحدد للمؤسسة',
            409,
          );
        }
      }
      if (effectiveSector !== undefined && kindId === undefined && existing.kindId) {
        // Sector change without kind change: existing kind must match.
        const kind = await prisma.institutionType.findUnique({
          where: { id: existing.kindId },
          select: { sector: true },
        });
        if (kind && kind.sector !== effectiveSector) {
          throw new AppError(
            'INSTITUTION_KIND_SECTOR_MISMATCH',
            'قطاع المؤسسة لا يطابق نوعها الحالي — غيّر النوع مع القطاع',
            409,
          );
        }
      }
      let supervisingAuthorityId: string | null | undefined;
      if (input.supervisingAuthorityCode !== undefined) {
        if (input.supervisingAuthorityCode === null) supervisingAuthorityId = null;
        else {
          const authority = await prisma.regulatoryAuthority.findUnique({
            where: { code: input.supervisingAuthorityCode },
            select: { id: true },
          });
          if (!authority) throw AppError.notFound('الجهة الرقابية المحددة غير موجودة في الكتالوج');
          supervisingAuthorityId = authority.id;
        }
      }
      if (input.parentInstitutionId !== undefined && input.parentInstitutionId !== null) {
        if (input.parentInstitutionId === id) {
          throw new AppError('PARENT_CYCLE', 'المؤسسة لا يمكن أن تكون تابعة لنفسها', 409);
        }
        const parent = await prisma.institution.findUnique({
          where: { id: input.parentInstitutionId },
          select: { id: true, sector: true, kindId: true },
        });
        if (!parent) throw AppError.notFound('المؤسسة الأم المحددة غير موجودة');
        // §6.6 — an affiliation parent must be a CLASSIFIED institution:
        // unclassified parents cannot legally host children.
        if (!parent.sector || !parent.kindId) {
          throw new AppError(
            'PARENT_SECTOR_MISMATCH',
            'المؤسسة الأم غير مصنّفة (قطاع/نوع) — صنّفها قبل ربط التبعية',
            409,
          );
        }
        const newSector = input.sector ?? existing.sector;
        if (newSector && parent.sector !== newSector) {
          throw new AppError(
            'PARENT_SECTOR_MISMATCH',
            'المؤسسة الأم تنتمي إلى قطاع مختلف — التبعية العابرة للقطاعات ممنوعة',
            409,
          );
        }
        // §6.6 — cycle check with visited-set protection AND an explicit
        // depth bound: reaching 16 levels is a REJECTION, never a silent
        // accept (the DB trigger is the invariant of record).
        const visited = new Set<string>();
        let cur: string | null = parent.id;
        let depth = 0;
        while (cur !== null) {
          if (cur === id) {
            throw new AppError('PARENT_CYCLE', 'لا يمكن ربط المؤسسة تحت سلسلة تعود إليها', 409);
          }
          if (visited.has(cur)) {
            throw new AppError('PARENT_CYCLE', 'اكتُشفت حلقة فاسدة في سلسلة التبعية', 409);
          }
          visited.add(cur);
          depth += 1;
          if (depth > 16) {
            throw new AppError(
              'INSTITUTION_AFFILIATION_DEPTH_EXCEEDED',
              'سلسلة التبعية أعمق من الحد المقرر (16 مستوى)',
              409,
            );
          }
          const row: { parentInstitutionId: string | null } | null = await prisma.institution.findUnique({
            where: { id: cur },
            select: { parentInstitutionId: true },
          });
          cur = row?.parentInstitutionId ?? null;
        }
      }

      await prisma.$transaction(async (tx) => {
        const updated = await tx.institution.update({
          where: { id },
          data: {
            ...(input.sector !== undefined ? { sector: input.sector } : {}),
            ...(kindId !== undefined ? { kindId } : {}),
            ...(input.ownership !== undefined ? { ownership: input.ownership } : {}),
            ...(supervisingAuthorityId !== undefined ? { supervisingAuthorityId } : {}),
            ...(input.establishmentDecisionNumber !== undefined ? { establishmentDecisionNumber: input.establishmentDecisionNumber } : {}),
            ...(input.establishmentDecisionDate !== undefined ? { establishmentDecisionDate: input.establishmentDecisionDate } : {}),
            ...(input.parentInstitutionId !== undefined ? { parentInstitutionId: input.parentInstitutionId } : {}),
          },
        });
        await tx.auditLog.create({
          data: {
            userId: req.user!.id,
            institutionId: id,
            action: 'institution.classification.update',
            resourceType: 'Institution',
            resourceId: id,
            metadata: { changes: input },
          },
        });
        return updated;
      });
      // Respond with the classified projection (relations included).
      const classified = await prisma.institution.findUnique({
        where: { id },
        select: {
          id: true, name: true, nameEn: true, slug: true, status: true,
          sector: true, ownership: true,
          establishmentDecisionNumber: true, establishmentDecisionDate: true,
          parentInstitutionId: true, createdAt: true, updatedAt: true,
          kind: { select: { id: true, code: true, nameAr: true, nameEn: true, sector: true } },
          supervisingAuthority: { select: { id: true, code: true, nameAr: true, nameEn: true } },
          parentInstitution: { select: { id: true, name: true, slug: true } },
        },
      });
      res.json({ data: { institution: classified } });
    } catch (e) {
      // §6.6 — the affiliation trigger (ulara_institution_check_parent)
      // is the invariant of record; map its exceptions to Arabic 409s.
      if (e instanceof Error) {
        const message = e.message;
        if (message.includes('INSTITUTION_AFFILIATION_CYCLE')) {
          return next(new AppError('PARENT_CYCLE', 'لا يمكن ربط المؤسسة تحت سلسلة تعود إليها', 409));
        }
        if (message.includes('INSTITUTION_AFFILIATION_CORRUPT_CYCLE')) {
          return next(new AppError('PARENT_CYCLE', 'اكتُشفت حلقة فاسدة في سلسلة التبعية', 409));
        }
        if (message.includes('INSTITUTION_AFFILIATION_DEPTH_EXCEEDED')) {
          return next(new AppError('INSTITUTION_AFFILIATION_DEPTH_EXCEEDED', 'سلسلة التبعية أعمق من الحد المقرر (16 مستوى)', 409));
        }
        if (message.includes('INSTITUTION_AFFILIATION_PARENT_UNCLASSIFIED')) {
          return next(new AppError('PARENT_SECTOR_MISMATCH', 'المؤسسة الأم غير مصنّفة (قطاع/نوع) — صنّفها قبل ربط التبعية', 409));
        }
        if (message.includes('INSTITUTION_AFFILIATION_CROSS_SECTOR')) {
          return next(new AppError('PARENT_SECTOR_MISMATCH', 'المؤسسة الأم تنتمي إلى قطاع مختلف — التبعية العابرة للقطاعات ممنوعة', 409));
        }
        if (message.includes('INSTITUTION_AFFILIATION_PARENT_MISSING')) {
          return next(AppError.notFound('المؤسسة الأم المحددة غير موجودة'));
        }
      }
      next(e);
    }
  },
);

export default router;
