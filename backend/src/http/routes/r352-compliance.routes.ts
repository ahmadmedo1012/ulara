/**
 * r352 — compliance: external accreditation, operational licenses,
 * regulatory inspections, findings, corrective actions, internal
 * self-assessments, and evidence.
 *
 * Mounted at '/api/v1/compliance' (see app.ts).
 * External records (accreditation/licenses/inspections/findings/
 * corrective actions/evidence): ACCREDITATION_MANAGE.
 * Internal self-assessments: QUALITY_INTERNAL_MANAGE — granted to
 * NOBODY by default (DECISIONS.md D8): the QA office's workflow is
 * deliberately separate from both the QUALITY role's read-only
 * oversight and the National Center's external accreditation.
 */
import { Router } from 'express';
import { Prisma } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '../../db.js';
import { authMiddleware } from '../middleware/auth.js';
import { requireInstitution } from '../middleware/institution.js';
import { requireCapability, requireInstitutionRead } from '../middleware/requireCapability.js';
import { validate } from '../validate.js';
import { AppError } from '../../lib/errors.js';
import { pageWindow, pageResult } from '../../lib/pagination.js';
import { governanceKeyInstitution } from '../../lib/tenant-guards.js';
import {
  ACCREDITATION_TRANSITIONS, CORRECTIVE_ACTION_TRANSITIONS, FINDING_TRANSITIONS,
  INSPECTION_TRANSITIONS, LICENSE_TRANSITIONS, SELF_ASSESSMENT_TRANSITIONS,
  transitionAllowed,
} from '../../lib/lifecycle-rules.js';
import {
  accreditationListSchema, accreditationCreateSchema, accreditationUpdateSchema,
  licenseListSchema, licenseCreateSchema, licenseUpdateSchema,
  inspectionListSchema, inspectionCreateSchema, inspectionUpdateSchema,
  findingListSchema, findingCreateSchema, findingUpdateSchema,
  correctiveActionCreateSchema, correctiveActionUpdateSchema,
  selfAssessmentListSchema, selfAssessmentCreateSchema, selfAssessmentUpdateSchema,
  selfAssessmentItemUpsertSchema, selfAssessmentCorrectiveActionSchema,
  evidenceListSchema, evidenceCreateSchema,
} from '../../modules/r352/dto.js';

const router = Router();

router.use(authMiddleware, requireInstitution);

async function audit(
  tx: Prisma.TransactionClient,
  userId: string, institutionId: string, action: string,
  resourceType: string, resourceId: string, metadata: unknown,
) {
  await tx.auditLog.create({
    data: { userId, institutionId, action, resourceType, resourceId, metadata: metadata as object },
  });
}

/** Resolve the seeded authority by code (404 when unknown). */
async function requireAuthority(code: string) {
  const authority = await prisma.regulatoryAuthority.findUnique({
    where: { code }, select: { id: true },
  });
  if (!authority) throw AppError.notFound('الجهة الرقابية المحددة غير موجودة في الكتالوج');
  return authority;
}

/**
 * r352 final closure (§4) — validate EVERY non-null scope target
 * IN-INSTITUTION, independently of every other field and of the
 * scopeType label: the pre-fix helper checked a target only when its
 * matching scopeType was selected, so a foreign institution's
 * orgUnitId/programId rode an omitted or mismatched scopeType
 * straight into the persisted row (and later leaked through the
 * list-detail includes). The DTO invariant upstream now guarantees
 * scopeType/target-id coherence; this is the belt that proves TENANT
 * OWNERSHIP for every id that can exist — the same per-field contract
 * the findings-creation path already enforced.
 */
async function assertScopeTargets(
  institutionId: string,
  orgUnitId?: string | null,
  programId?: string | null,
): Promise<void> {
  if (orgUnitId) {
    const unit = await prisma.organizationalUnit.findUnique({
      where: { id: orgUnitId }, select: { institutionId: true },
    });
    if (!unit || unit.institutionId !== institutionId) {
      throw new AppError('ACCREDITATION_SCOPE_INVALID', 'وحدة النطاق المحددة لا تنتمي إلى مؤسستك', 400);
    }
  }
  if (programId) {
    const program = await prisma.program.findUnique({
      where: { id: programId }, select: { institutionId: true },
    });
    if (!program || program.institutionId !== institutionId) {
      throw new AppError('ACCREDITATION_SCOPE_INVALID', 'برنامج النطاق المحدد لا ينتمي إلى مؤسستك', 400);
    }
  }
}

// ── external accreditations ────────────────────────────────────────
router.get('/accreditations', requireInstitutionRead('ACCREDITATION_MANAGE', 'QUALITY_INTERNAL_MANAGE'), validate(accreditationListSchema, 'query'), async (req, res, next) => {
  try {
    const { page, limit, cursor, status, type } = req.query as unknown as z.infer<typeof accreditationListSchema>;
    const where: Prisma.ExternalAccreditationWhereInput = {
      institutionId: req.institution!.id,
      ...(status ? { status } : {}),
      ...(type ? { type } : {}),
    };
    const [total, data] = await Promise.all([
      prisma.externalAccreditation.count({ where }),
      prisma.externalAccreditation.findMany({
        where,
        include: {
          authority: { select: { id: true, code: true, nameAr: true } },
          criteriaSet: { select: { id: true, code: true, version: true, nameAr: true } },
          orgUnit: { select: { id: true, nameAr: true } },
          program: { select: { id: true, code: true, nameAr: true } },
        },
        // r444: createdAt desc keeps the browse order; the id tiebreaker is
        // the deterministic cursor seat (created values can tie).
        orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
        ...pageWindow({ page, limit, cursor }),
      }),
    ]);
    const paged = pageResult(data, { page, limit, cursor }, total);
    res.json({ data: paged.rows, meta: paged.meta });
  } catch (e) {
    next(e);
  }
});

router.post(
  '/accreditations',
  requireCapability('ACCREDITATION_MANAGE'),
  validate(accreditationCreateSchema),
  async (req, res, next) => {
    try {
      const institutionId = req.institution!.id;
      const input = req.body as z.infer<typeof accreditationCreateSchema>;
      const authority = await requireAuthority(input.authorityCode);
      await assertScopeTargets(institutionId, input.orgUnitId, input.programId);
      if (input.criteriaSetId) {
        const set = await prisma.accreditationCriteriaSet.findUnique({
          where: { id: input.criteriaSetId }, select: { id: true },
        });
        if (!set) throw AppError.notFound('مجموعة المعايير المحددة غير موجودة');
      }
      const accreditation = await prisma.$transaction(async (tx) => {
        const created = await tx.externalAccreditation.create({
          data: {
            institutionId,
            scopeType: input.scopeType ?? 'INSTITUTION',
            orgUnitId: input.orgUnitId ?? null,
            programId: input.programId ?? null,
            authorityId: authority.id,
            type: input.type,
            decisionNumber: input.decisionNumber ?? null,
            decisionDate: input.decisionDate ?? null,
            effectiveFrom: input.effectiveFrom ?? null,
            effectiveTo: input.effectiveTo ?? null,
            criteriaSetId: input.criteriaSetId ?? null,
            reportRef: input.reportRef ?? null,
            notes: input.notes ?? null,
            createdById: req.user!.id,
          },
        });
        await audit(tx, req.user!.id, institutionId, 'accreditation.create', 'ExternalAccreditation', created.id, {
          type: input.type, authorityCode: input.authorityCode,
        });
        return created;
      });
      res.status(201).json({ data: accreditation });
    } catch (e) {
      next(e);
    }
  },
);

async function requireAccreditation(institutionId: string, id: string) {
  const row = await prisma.externalAccreditation.findUnique({
    where: { id }, select: { id: true, institutionId: true, status: true },
  });
  if (!row || row.institutionId !== institutionId) {
    throw AppError.notFound('سجل الاعتماد المطلوب غير موجود');
  }
  return row;
}

router.patch(
  '/accreditations/:id',
  requireCapability('ACCREDITATION_MANAGE'),
  validate(accreditationUpdateSchema),
  async (req, res, next) => {
    try {
      const institutionId = req.institution!.id;
      const existing = await requireAccreditation(institutionId, req.params.id!);
      const input = req.body as z.infer<typeof accreditationUpdateSchema>;
      if (input.status && input.status !== existing.status) {
        if (!transitionAllowed(ACCREDITATION_TRANSITIONS, existing.status as 'PENDING', input.status)) {
          throw new AppError('ACCREDITATION_INVALID_TRANSITION', 'انتقال حالة الاعتماد غير مسموح', 409);
        }
      }
      const updated = await prisma.$transaction(async (tx) => {
        const row = await tx.externalAccreditation.update({
          where: { id: existing.id },
          data: {
            ...(input.status !== undefined ? { status: input.status } : {}),
            ...(input.decisionNumber !== undefined ? { decisionNumber: input.decisionNumber } : {}),
            ...(input.decisionDate !== undefined ? { decisionDate: input.decisionDate } : {}),
            ...(input.effectiveFrom !== undefined ? { effectiveFrom: input.effectiveFrom } : {}),
            ...(input.effectiveTo !== undefined ? { effectiveTo: input.effectiveTo } : {}),
            ...(input.reportRef !== undefined ? { reportRef: input.reportRef } : {}),
            ...(input.notes !== undefined ? { notes: input.notes } : {}),
          },
        });
        await audit(tx, req.user!.id, institutionId, 'accreditation.update', 'ExternalAccreditation', existing.id, { changes: input });
        return row;
      });
      res.json({ data: updated });
    } catch (e) {
      next(e);
    }
  },
);

// ── operational licenses ───────────────────────────────────────────
router.get('/licenses', requireInstitutionRead('ACCREDITATION_MANAGE', 'QUALITY_INTERNAL_MANAGE'), validate(licenseListSchema, 'query'), async (req, res, next) => {
  try {
    const { page, limit, cursor, status, kind } = req.query as unknown as z.infer<typeof licenseListSchema>;
    const where: Prisma.OperationalLicenseWhereInput = {
      institutionId: req.institution!.id,
      ...(status ? { status } : {}),
      ...(kind ? { kind } : {}),
    };
    const [total, data] = await Promise.all([
      prisma.operationalLicense.count({ where }),
      prisma.operationalLicense.findMany({
        where,
        include: {
          authority: { select: { id: true, code: true, nameAr: true } },
          orgUnit: { select: { id: true, nameAr: true } },
          program: { select: { id: true, code: true, nameAr: true } },
        },
        // r444: createdAt desc keeps the browse order; the id tiebreaker is
        // the deterministic cursor seat (created values can tie).
        orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
        ...pageWindow({ page, limit, cursor }),
      }),
    ]);
    const paged = pageResult(data, { page, limit, cursor }, total);
    res.json({ data: paged.rows, meta: paged.meta });
  } catch (e) {
    next(e);
  }
});

router.post(
  '/licenses',
  requireCapability('ACCREDITATION_MANAGE'),
  validate(licenseCreateSchema),
  async (req, res, next) => {
    try {
      const institutionId = req.institution!.id;
      const input = req.body as z.infer<typeof licenseCreateSchema>;
      const authority = await requireAuthority(input.authorityCode);
      await assertScopeTargets(institutionId, input.orgUnitId, input.programId);
      const license = await prisma.$transaction(async (tx) => {
        const created = await tx.operationalLicense.create({
          data: {
            institutionId,
            authorityId: authority.id,
            kind: input.kind,
            licenseNumber: input.licenseNumber ?? null,
            scopeType: input.scopeType ?? null,
            orgUnitId: input.orgUnitId ?? null,
            programId: input.programId ?? null,
            issuedAt: input.issuedAt ?? null,
            expiresAt: input.expiresAt ?? null,
            conditions: input.conditions ?? null,
            documentRef: input.documentRef ?? null,
            createdById: req.user!.id,
          },
        });
        await audit(tx, req.user!.id, institutionId, 'license.create', 'OperationalLicense', created.id, {
          kind: input.kind, authorityCode: input.authorityCode,
        });
        return created;
      });
      res.status(201).json({ data: license });
    } catch (e) {
      next(e);
    }
  },
);

async function requireLicense(institutionId: string, id: string) {
  const row = await prisma.operationalLicense.findUnique({
    where: { id }, select: { id: true, institutionId: true, status: true },
  });
  if (!row || row.institutionId !== institutionId) {
    throw AppError.notFound('سجل الترخيص المطلوب غير موجود');
  }
  return row;
}

router.patch(
  '/licenses/:id',
  requireCapability('ACCREDITATION_MANAGE'),
  validate(licenseUpdateSchema),
  async (req, res, next) => {
    try {
      const institutionId = req.institution!.id;
      const existing = await requireLicense(institutionId, req.params.id!);
      const input = req.body as z.infer<typeof licenseUpdateSchema>;
      if (input.status && input.status !== existing.status) {
        if (!transitionAllowed(LICENSE_TRANSITIONS, existing.status as 'PENDING', input.status)) {
          throw new AppError('LICENSE_INVALID_TRANSITION', 'انتقال حالة الترخيص غير مسموح', 409);
        }
      }
      const updated = await prisma.$transaction(async (tx) => {
        const row = await tx.operationalLicense.update({
          where: { id: existing.id },
          data: {
            ...(input.status !== undefined ? { status: input.status } : {}),
            ...(input.licenseNumber !== undefined ? { licenseNumber: input.licenseNumber } : {}),
            ...(input.issuedAt !== undefined ? { issuedAt: input.issuedAt } : {}),
            ...(input.expiresAt !== undefined ? { expiresAt: input.expiresAt } : {}),
            ...(input.conditions !== undefined ? { conditions: input.conditions } : {}),
            ...(input.documentRef !== undefined ? { documentRef: input.documentRef } : {}),
            // What the owner checked is no longer what the record says.
            verifiedAt: null,
            verifiedById: null,
          },
        });
        await audit(tx, req.user!.id, institutionId, 'license.update', 'OperationalLicense', existing.id, { changes: input });
        return row;
      });
      res.json({ data: updated });
    } catch (e) {
      next(e);
    }
  },
);

// ── inspections ────────────────────────────────────────────────────
router.get('/inspections', requireInstitutionRead('ACCREDITATION_MANAGE', 'QUALITY_INTERNAL_MANAGE'), validate(inspectionListSchema, 'query'), async (req, res, next) => {
  try {
    const { page, limit, cursor, status } = req.query as unknown as z.infer<typeof inspectionListSchema>;
    const where: Prisma.RegulatoryInspectionWhereInput = {
      institutionId: req.institution!.id,
      ...(status ? { status } : {}),
    };
    const [total, data] = await Promise.all([
      prisma.regulatoryInspection.count({ where }),
      prisma.regulatoryInspection.findMany({
        where,
        include: {
          authority: { select: { id: true, code: true, nameAr: true } },
          orgUnit: { select: { id: true, nameAr: true } },
          _count: { select: { findings: true } },
        },
        // r444: createdAt desc keeps the browse order; the id tiebreaker is
        // the deterministic cursor seat (created values can tie).
        orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
        ...pageWindow({ page, limit, cursor }),
      }),
    ]);
    const paged = pageResult(data, { page, limit, cursor }, total);
    res.json({
      data: paged.rows.map(({ _count, ...row }) => ({ ...row, findingCount: _count.findings })),
      meta: paged.meta,
    });
  } catch (e) {
    next(e);
  }
});

router.post(
  '/inspections',
  requireCapability('ACCREDITATION_MANAGE'),
  validate(inspectionCreateSchema),
  async (req, res, next) => {
    try {
      const institutionId = req.institution!.id;
      const input = req.body as z.infer<typeof inspectionCreateSchema>;
      const authority = await requireAuthority(input.authorityCode);
      if (input.orgUnitId) {
        const unit = await prisma.organizationalUnit.findUnique({
          where: { id: input.orgUnitId }, select: { institutionId: true },
        });
        if (!unit || unit.institutionId !== institutionId) {
          throw AppError.notFound('الوحدة التنظيمية المحددة غير موجودة في مؤسستك');
        }
      }
      const inspection = await prisma.$transaction(async (tx) => {
        const created = await tx.regulatoryInspection.create({
          data: {
            institutionId,
            authorityId: authority.id,
            kind: input.kind,
            orgUnitId: input.orgUnitId ?? null,
            scheduledAt: input.scheduledAt ?? null,
            reportRef: input.reportRef ?? null,
            createdById: req.user!.id,
          },
        });
        await audit(tx, req.user!.id, institutionId, 'inspection.create', 'RegulatoryInspection', created.id, {
          kind: input.kind, authorityCode: input.authorityCode,
        });
        return created;
      });
      res.status(201).json({ data: inspection });
    } catch (e) {
      next(e);
    }
  },
);

async function requireInspection(institutionId: string, id: string) {
  const row = await prisma.regulatoryInspection.findUnique({
    where: { id }, select: { id: true, institutionId: true, status: true },
  });
  if (!row || row.institutionId !== institutionId) {
    throw AppError.notFound('زيارة التفتيش المطلوبة غير موجودة');
  }
  return row;
}

router.patch(
  '/inspections/:id',
  requireCapability('ACCREDITATION_MANAGE'),
  validate(inspectionUpdateSchema),
  async (req, res, next) => {
    try {
      const institutionId = req.institution!.id;
      const existing = await requireInspection(institutionId, req.params.id!);
      const input = req.body as z.infer<typeof inspectionUpdateSchema>;
      if (input.status && input.status !== existing.status) {
        if (!transitionAllowed(INSPECTION_TRANSITIONS, existing.status as 'SCHEDULED', input.status)) {
          throw new AppError('INSPECTION_INVALID_TRANSITION', 'انتقال حالة التفتيش غير مسموح', 409);
        }
      }
      const updated = await prisma.$transaction(async (tx) => {
        const row = await tx.regulatoryInspection.update({
          where: { id: existing.id },
          data: {
            ...(input.scheduledAt !== undefined ? { scheduledAt: input.scheduledAt } : {}),
            ...(input.conductedAt !== undefined ? { conductedAt: input.conductedAt } : {}),
            ...(input.status !== undefined ? { status: input.status } : {}),
            ...(input.summary !== undefined ? { summary: input.summary } : {}),
            ...(input.reportRef !== undefined ? { reportRef: input.reportRef } : {}),
          },
        });
        await audit(tx, req.user!.id, institutionId, 'inspection.update', 'RegulatoryInspection', existing.id, { changes: input });
        return row;
      });
      res.json({ data: updated });
    } catch (e) {
      next(e);
    }
  },
);

// ── findings + corrective actions ──────────────────────────────────
router.get('/findings', requireInstitutionRead('ACCREDITATION_MANAGE', 'QUALITY_INTERNAL_MANAGE'), validate(findingListSchema, 'query'), async (req, res, next) => {
  try {
    const { page, limit, cursor, status, severity } = req.query as unknown as z.infer<typeof findingListSchema>;
    const where: Prisma.ComplianceFindingWhereInput = {
      institutionId: req.institution!.id,
      ...(status ? { status } : {}),
      ...(severity ? { severity } : {}),
    };
    const [total, data] = await Promise.all([
      prisma.complianceFinding.count({ where }),
      prisma.complianceFinding.findMany({
        where,
        include: {
          inspection: { select: { id: true, kind: true, conductedAt: true } },
          externalAccreditation: { select: { id: true, type: true, status: true } },
          orgUnit: { select: { id: true, nameAr: true } },
          program: { select: { id: true, code: true, nameAr: true } },
          correctiveActions: true,
        },
        // r444: createdAt desc keeps the browse order; the id tiebreaker is
        // the deterministic cursor seat (created values can tie).
        orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
        ...pageWindow({ page, limit, cursor }),
      }),
    ]);
    const paged = pageResult(data, { page, limit, cursor }, total);
    res.json({ data: paged.rows, meta: paged.meta });
  } catch (e) {
    next(e);
  }
});

router.post(
  '/findings',
  requireCapability('ACCREDITATION_MANAGE'),
  validate(findingCreateSchema),
  async (req, res, next) => {
    try {
      const institutionId = req.institution!.id;
      const input = req.body as z.infer<typeof findingCreateSchema>;
      if (input.inspectionId) await requireInspection(institutionId, input.inspectionId);
      if (input.externalAccreditationId) await requireAccreditation(institutionId, input.externalAccreditationId);
      // Tenant isolation: EVERY scope target id must belong to the caller's
      // institution — checked per-field, independently of the other fields
      // (the pre-fix bug: the passed scopeType was computed from
      // orgUnitId only, so a foreign institution's programId was stored
      // unvalidated and then leaked through the list's program include).
      // assertScopeTargets now carries the same per-field contract for
      // every compliance surface (§4): each non-null id is validated on
      // its own, scopeType label or not.
      await assertScopeTargets(institutionId, input.orgUnitId, input.programId);
      const finding = await prisma.$transaction(async (tx) => {
        const created = await tx.complianceFinding.create({
          data: {
            institutionId,
            inspectionId: input.inspectionId ?? null,
            externalAccreditationId: input.externalAccreditationId ?? null,
            orgUnitId: input.orgUnitId ?? null,
            programId: input.programId ?? null,
            severity: input.severity,
            titleAr: input.titleAr,
            description: input.description ?? null,
            legalReference: input.legalReference ?? null,
            dueDate: input.dueDate ?? null,
            createdById: req.user!.id,
          },
        });
        await audit(tx, req.user!.id, institutionId, 'finding.create', 'ComplianceFinding', created.id, {
          severity: input.severity, titleAr: input.titleAr,
        });
        return created;
      });
      res.status(201).json({ data: finding });
    } catch (e) {
      next(e);
    }
  },
);

async function requireFinding(institutionId: string, id: string) {
  const row = await prisma.complianceFinding.findUnique({
    where: { id }, select: { id: true, institutionId: true, status: true },
  });
  if (!row || row.institutionId !== institutionId) {
    throw AppError.notFound('الملاحظة المطلوبة غير موجودة');
  }
  return row;
}

router.patch(
  '/findings/:id',
  requireCapability('ACCREDITATION_MANAGE'),
  validate(findingUpdateSchema),
  async (req, res, next) => {
    try {
      const institutionId = req.institution!.id;
      const existing = await requireFinding(institutionId, req.params.id!);
      const input = req.body as z.infer<typeof findingUpdateSchema>;
      if (input.status && input.status !== existing.status) {
        if (!transitionAllowed(FINDING_TRANSITIONS, existing.status as 'OPEN', input.status)) {
          throw new AppError('FINDING_INVALID_TRANSITION', 'انتقال حالة الملاحظة غير مسموح', 409);
        }
      }
      const updated = await prisma.$transaction(async (tx) => {
        const row = await tx.complianceFinding.update({
          where: { id: existing.id },
          data: {
            ...(input.status !== undefined ? { status: input.status } : {}),
            ...(input.status === 'RESOLVED' ? { resolvedAt: new Date() } : {}),
            ...(input.status === 'CLOSED' ? { closedAt: new Date() } : {}),
            ...(input.dueDate !== undefined ? { dueDate: input.dueDate } : {}),
            ...(input.description !== undefined ? { description: input.description } : {}),
          },
        });
        await audit(tx, req.user!.id, institutionId, 'finding.update', 'ComplianceFinding', existing.id, { changes: input });
        return row;
      });
      res.json({ data: updated });
    } catch (e) {
      next(e);
    }
  },
);

router.post(
  '/findings/:id/corrective-actions',
  requireCapability('ACCREDITATION_MANAGE'),
  validate(correctiveActionCreateSchema),
  async (req, res, next) => {
    try {
      const institutionId = req.institution!.id;
      const finding = await requireFinding(institutionId, req.params.id!);
      const input = req.body as z.infer<typeof correctiveActionCreateSchema>;
      if (input.ownerPersonId) {
        const person = await prisma.institutionalPerson.findUnique({
          where: { id: input.ownerPersonId }, select: { institutionId: true },
        });
        if (!person || person.institutionId !== institutionId) {
          throw AppError.notFound('المسؤول المحدد غير موجود في مؤسستك');
        }
      }
      const plan = await prisma.$transaction(async (tx) => {
        const created = await tx.correctiveActionPlan.create({
          data: {
            findingId: finding.id,
            ownerPersonId: input.ownerPersonId ?? null,
            planText: input.planText,
            targetDate: input.targetDate ?? null,
            approvedById: req.user!.id,
          },
        });
        await audit(tx, req.user!.id, institutionId, 'corrective_action.create', 'CorrectiveActionPlan', created.id, {
          findingId: finding.id,
        });
        return created;
      });
      res.status(201).json({ data: plan });
    } catch (e) {
      next(e);
    }
  },
);

router.patch(
  '/corrective-actions/:id',
  requireCapability('ACCREDITATION_MANAGE'),
  validate(correctiveActionUpdateSchema),
  async (req, res, next) => {
    try {
      const institutionId = req.institution!.id;
      const plan = await prisma.correctiveActionPlan.findUnique({
        where: { id: req.params.id! },
        select: { id: true, status: true, finding: { select: { institutionId: true } } },
      });
      if (!plan || plan.finding.institutionId !== institutionId) {
        throw AppError.notFound('خطة التصحيح المطلوبة غير موجودة');
      }
      const input = req.body as z.infer<typeof correctiveActionUpdateSchema>;
      if (input.status && input.status !== plan.status) {
        if (!transitionAllowed(CORRECTIVE_ACTION_TRANSITIONS, plan.status as 'PLANNED', input.status)) {
          throw new AppError('CORRECTIVE_ACTION_INVALID_TRANSITION', 'انتقال حالة خطة التصحيح غير مسموح', 409);
        }
      }
      const updated = await prisma.$transaction(async (tx) => {
        const row = await tx.correctiveActionPlan.update({
          where: { id: plan.id },
          data: {
            ...(input.status !== undefined ? { status: input.status } : {}),
            ...(input.status === 'COMPLETED' ? { completedAt: input.completedAt ?? new Date() } : {}),
            ...(input.verificationRef !== undefined ? { verificationRef: input.verificationRef } : {}),
          },
        });
        await audit(tx, req.user!.id, institutionId, 'corrective_action.update', 'CorrectiveActionPlan', plan.id, { changes: input });
        return row;
      });
      res.json({ data: updated });
    } catch (e) {
      next(e);
    }
  },
);

// ── internal self-assessments (QUALITY_INTERNAL_MANAGE) ───────────
router.get('/self-assessments', requireInstitutionRead('ACCREDITATION_MANAGE', 'QUALITY_INTERNAL_MANAGE'), validate(selfAssessmentListSchema, 'query'), async (req, res, next) => {
  try {
    const { page, limit, cursor, status } = req.query as unknown as z.infer<typeof selfAssessmentListSchema>;
    const where: Prisma.InternalSelfAssessmentWhereInput = {
      institutionId: req.institution!.id,
      ...(status ? { status } : {}),
    };
    const [total, data] = await Promise.all([
      prisma.internalSelfAssessment.count({ where }),
      prisma.internalSelfAssessment.findMany({
        where,
        include: {
          orgUnit: { select: { id: true, nameAr: true } },
          criteriaSet: { select: { id: true, code: true, version: true, nameAr: true } },
        },
        // r444: createdAt desc keeps the browse order; the id tiebreaker is
        // the deterministic cursor seat (created values can tie).
        orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
        ...pageWindow({ page, limit, cursor }),
      }),
    ]);
    const paged = pageResult(data, { page, limit, cursor }, total);
    res.json({ data: paged.rows, meta: paged.meta });
  } catch (e) {
    next(e);
  }
});

router.post(
  '/self-assessments',
  requireCapability('QUALITY_INTERNAL_MANAGE'),
  validate(selfAssessmentCreateSchema),
  async (req, res, next) => {
    try {
      const institutionId = req.institution!.id;
      const input = req.body as z.infer<typeof selfAssessmentCreateSchema>;
      if (input.orgUnitId) {
        const unit = await prisma.organizationalUnit.findUnique({
          where: { id: input.orgUnitId }, select: { institutionId: true },
        });
        if (!unit || unit.institutionId !== institutionId) {
          throw AppError.notFound('الوحدة التنظيمية المحددة غير موجودة في مؤسستك');
        }
      }
      // §8 — program-scoped assessment: the program belongs to the institution.
      if (input.programId) {
        const program = await prisma.program.findUnique({
          where: { id: input.programId }, select: { institutionId: true },
        });
        if (!program || program.institutionId !== institutionId) {
          throw AppError.notFound('البرنامج المحدد غير موجود في مؤسستك');
        }
      }
      // §4 reference audit — criteriaSetId is a GLOBAL catalog reference
      // (the seeded AccreditationCriteriaSet table): any institution may
      // cite it, but a nonexistent id must fail as a clean 404 instead of a
      // P2003 foreign-key 500 (the same contract the accreditation create
      // path already enforces for its criteriaSetId).
      if (input.criteriaSetId) {
        const set = await prisma.accreditationCriteriaSet.findUnique({
          where: { id: input.criteriaSetId }, select: { id: true },
        });
        if (!set) throw AppError.notFound('مجموعة المعايير المحددة غير موجودة');
      }
      const assessment = await prisma.$transaction(async (tx) => {
        const created = await tx.internalSelfAssessment.create({
          data: {
            institutionId,
            periodLabel: input.periodLabel,
            orgUnitId: input.orgUnitId ?? null,
            programId: input.programId ?? null,
            criteriaSetId: input.criteriaSetId ?? null,
            summary: input.summary ?? null,
            createdById: req.user!.id,
          },
        });
        await audit(tx, req.user!.id, institutionId, 'self_assessment.create', 'InternalSelfAssessment', created.id, {
          periodLabel: input.periodLabel,
        });
        return created;
      });
      res.status(201).json({ data: assessment });
    } catch (e) {
      next(e);
    }
  },
);

router.patch(
  '/self-assessments/:id',
  requireCapability('QUALITY_INTERNAL_MANAGE'),
  validate(selfAssessmentUpdateSchema),
  async (req, res, next) => {
    try {
      const institutionId = req.institution!.id;
      const assessment = await prisma.internalSelfAssessment.findUnique({
        where: { id: req.params.id! },
        select: { id: true, status: true, institutionId: true },
      });
      if (!assessment || assessment.institutionId !== institutionId) {
        throw AppError.notFound('التقييم الذاتي المطلوب غير موجود');
      }
      const input = req.body as z.infer<typeof selfAssessmentUpdateSchema>;
      if (input.status && input.status !== assessment.status) {
        if (!transitionAllowed(SELF_ASSESSMENT_TRANSITIONS, assessment.status as 'DRAFT', input.status)) {
          throw new AppError('SELF_ASSESSMENT_INVALID_TRANSITION', 'انتقال حالة التقييم الذاتي غير مسموح', 409);
        }
      }
      const updated = await prisma.$transaction(async (tx) => {
        const row = await tx.internalSelfAssessment.update({
          where: { id: assessment.id },
          data: {
            ...(input.status !== undefined ? { status: input.status } : {}),
            ...(input.status === 'SUBMITTED' ? { submittedAt: new Date() } : {}),
            ...(input.status === 'APPROVED' ? { approvedAt: new Date() } : {}),
            ...(input.summary !== undefined ? { summary: input.summary } : {}),
          },
        });
        await audit(tx, req.user!.id, institutionId, 'self_assessment.update', 'InternalSelfAssessment', assessment.id, { changes: input });
        return row;
      });
      res.json({ data: updated });
    } catch (e) {
      next(e);
    }
  },
);

// ── self-assessment items (§8 — criterion-level responses) ─────────
router.get('/self-assessments/:id/items', requireInstitutionRead('ACCREDITATION_MANAGE', 'QUALITY_INTERNAL_MANAGE'), async (req, res, next) => {
  try {
    const institutionId = req.institution!.id;
    const assessment = await prisma.internalSelfAssessment.findUnique({
      where: { id: req.params.id! },
      select: { id: true, institutionId: true, status: true },
    });
    if (!assessment || assessment.institutionId !== institutionId) {
      throw AppError.notFound('التقييم الذاتي المطلوب غير موجود');
    }
    const data = await prisma.selfAssessmentItem.findMany({
      where: { assessmentId: assessment.id },
      include: {
        criteriaItem: { select: { id: true, code: true, titleAr: true, sortOrder: true } },
        assessorPerson: { select: { id: true, fullNameAr: true } },
        correctiveActions: { select: { id: true, status: true, targetDate: true } },
      },
      orderBy: { criteriaItem: { sortOrder: 'asc' } },
    });
    res.json({ data });
  } catch (e) {
    next(e);
  }
});

/**
 * PUT (upsert) one criterion response. The criteria item must belong to
 * the assessment's criteria set — responses can never mix items from
 * unrelated versions, authorities, or accreditation types (the FK chain
 * criteriaItem → criteriaSet is verified server-side).
 */
router.put(
  '/self-assessments/:id/items',
  requireCapability('QUALITY_INTERNAL_MANAGE'),
  validate(selfAssessmentItemUpsertSchema),
  async (req, res, next) => {
    try {
      const institutionId = req.institution!.id;
      const assessment = await prisma.internalSelfAssessment.findUnique({
        where: { id: req.params.id! },
        select: { id: true, institutionId: true, status: true, criteriaSetId: true },
      });
      if (!assessment || assessment.institutionId !== institutionId) {
        throw AppError.notFound('التقييم الذاتي المطلوب غير موجود');
      }
      if (assessment.status !== 'DRAFT' && assessment.status !== 'UNDER_REVIEW') {
        throw new AppError(
          'SELF_ASSESSMENT_INVALID_TRANSITION',
          'لا يمكن تعديل استجابات المعايير بعد اعتماد التقييم',
          409,
        );
      }
      if (!assessment.criteriaSetId) {
        throw AppError.badRequest('التقييم الذاتي غير مرتبط بمجموعة معايير — حدّدها أولًا');
      }
      const input = req.body as z.infer<typeof selfAssessmentItemUpsertSchema>;
      const criteriaItem = await prisma.accreditationCriteriaItem.findUnique({
        where: { id: input.criteriaItemId },
        select: { id: true, criteriaSetId: true },
      });
      if (!criteriaItem || criteriaItem.criteriaSetId !== assessment.criteriaSetId) {
        throw AppError.badRequest('بند المعيار المحدد لا ينتمي إلى مجموعة معايير هذا التقييم');
      }
      if (input.assessorPersonId) {
        const person = await prisma.institutionalPerson.findUnique({
          where: { id: input.assessorPersonId },
          select: { institutionId: true },
        });
        if (!person || person.institutionId !== institutionId) {
          throw AppError.notFound('المقيّم المحدد غير موجود في مؤسستك');
        }
      }
      const item = await prisma.$transaction(async (tx) => {
        const row = await tx.selfAssessmentItem.upsert({
          where: {
            assessmentId_criteriaItemId: {
              assessmentId: assessment.id,
              criteriaItemId: input.criteriaItemId,
            },
          },
          create: {
            assessmentId: assessment.id,
            criteriaItemId: input.criteriaItemId,
            rating: input.rating ?? null,
            responseAr: input.responseAr ?? null,
            evidenceRefs: input.evidenceRefs ?? null,
            findingsAr: input.findingsAr ?? null,
            assessorPersonId: input.assessorPersonId ?? null,
          },
          update: {
            ...(input.rating !== undefined ? { rating: input.rating } : {}),
            ...(input.responseAr !== undefined ? { responseAr: input.responseAr } : {}),
            ...(input.evidenceRefs !== undefined ? { evidenceRefs: input.evidenceRefs } : {}),
            ...(input.findingsAr !== undefined ? { findingsAr: input.findingsAr } : {}),
            ...(input.assessorPersonId !== undefined ? { assessorPersonId: input.assessorPersonId } : {}),
          },
        });
        await audit(tx, req.user!.id, institutionId, 'self_assessment.item', 'SelfAssessmentItem', row.id, {
          assessmentId: assessment.id,
          criteriaItemId: input.criteriaItemId,
          rating: input.rating ?? null,
        });
        return row;
      });
      res.json({ data: item });
    } catch (e) {
      next(e);
    }
  },
);

/**
 * POST a corrective plan originating from one criterion-level issue
 * (§8 — link criterion-level findings to corrective plans).
 */
router.post(
  '/self-assessments/:id/items/:itemId/corrective-action',
  requireCapability('QUALITY_INTERNAL_MANAGE'),
  validate(selfAssessmentCorrectiveActionSchema),
  async (req, res, next) => {
    try {
      const institutionId = req.institution!.id;
      const assessment = await prisma.internalSelfAssessment.findUnique({
        where: { id: req.params.id! },
        select: { id: true, institutionId: true },
      });
      if (!assessment || assessment.institutionId !== institutionId) {
        throw AppError.notFound('التقييم الذاتي المطلوب غير موجود');
      }
      const item = await prisma.selfAssessmentItem.findUnique({
        where: { id: req.params.itemId! },
        select: { id: true, assessmentId: true },
      });
      if (!item || item.assessmentId !== assessment.id) {
        throw AppError.notFound('استجابة المعيار المحددة لا تنتمي إلى هذا التقييم');
      }
      const input = req.body as z.infer<typeof selfAssessmentCorrectiveActionSchema>;
      const plan = await prisma.$transaction(async (tx) => {
        const created = await tx.correctiveActionPlan.create({
          data: {
            findingId: await (async () => {
              // CorrectiveActionPlan requires a finding row: a synthetic
              // internal finding represents the criterion-level issue.
              const finding = await tx.complianceFinding.create({
                data: {
                  institutionId,
                  severity: 'MINOR',
                  titleAr: 'ملاحظة تقييم ذاتي على بند معيار',
                  description: input.planText,
                  legalReference: 'r352 internal self-assessment',
                  status: 'OPEN',
                  createdById: req.user!.id,
                },
              });
              return finding.id;
            })(),
            selfAssessmentItemId: item.id,
            planText: input.planText,
            targetDate: input.targetDate ?? null,
          },
        });
        await audit(tx, req.user!.id, institutionId, 'self_assessment.corrective_action', 'CorrectiveActionPlan', created.id, {
          assessmentId: assessment.id,
          selfAssessmentItemId: item.id,
        });
        return created;
      });
      res.status(201).json({ data: plan });
    } catch (e) {
      next(e);
    }
  },
);

// ── evidence ───────────────────────────────────────────────────────
router.get('/evidence', requireInstitutionRead('ACCREDITATION_MANAGE', 'QUALITY_INTERNAL_MANAGE'), validate(evidenceListSchema, 'query'), async (req, res, next) => {
  try {
    const { page, limit, cursor, ownerType, ownerId } = req.query as unknown as z.infer<typeof evidenceListSchema>;
    const where: Prisma.ComplianceEvidenceWhereInput = {
      institutionId: req.institution!.id,
      ...(ownerType ? { ownerType } : {}),
      ...(ownerId ? { ownerId } : {}),
    };
    const [total, data] = await Promise.all([
      prisma.complianceEvidence.count({ where }),
      prisma.complianceEvidence.findMany({
        where,
        // r444: createdAt desc keeps the browse order; the id tiebreaker is
        // the deterministic cursor seat (created values can tie).
        orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
        ...pageWindow({ page, limit, cursor }),
      }),
    ]);
    const paged = pageResult(data, { page, limit, cursor }, total);
    res.json({ data: paged.rows, meta: paged.meta });
  } catch (e) {
    next(e);
  }
});

router.post(
  '/evidence',
  requireCapability('ACCREDITATION_MANAGE'),
  validate(evidenceCreateSchema),
  async (req, res, next) => {
    try {
      const institutionId = req.institution!.id;
      const input = req.body as z.infer<typeof evidenceCreateSchema>;
      // The owning record must exist AND belong to the caller's institution.
      const ownerOk = await (async () => {
        switch (input.ownerType) {
          case 'ExternalAccreditation':
            return (await prisma.externalAccreditation.count({ where: { id: input.ownerId, institutionId } })) > 0;
          case 'CorrectiveActionPlan':
            return (
              await prisma.correctiveActionPlan.count({
                where: { id: input.ownerId, finding: { institutionId } },
              })
            ) > 0;
          case 'InternalSelfAssessment':
            return (await prisma.internalSelfAssessment.count({ where: { id: input.ownerId, institutionId } })) > 0;
          case 'RegulatoryInspection':
            return (await prisma.regulatoryInspection.count({ where: { id: input.ownerId, institutionId } })) > 0;
          case 'OperationalLicense':
            return (await prisma.operationalLicense.count({ where: { id: input.ownerId, institutionId } })) > 0;
          default:
            return false;
        }
      })();
      if (!ownerOk) {
        throw new AppError('EVIDENCE_OWNER_INVALID', 'السجل المالك للأدلة غير موجود في مؤسستك', 400);
      }
      // §9 — a binaryObject reference must be a governance-namespace key
      // bound to THIS institution — arbitrary URLs are never trusted.
      if (input.binaryObjectId && governanceKeyInstitution(input.binaryObjectId) !== institutionId) {
        throw new AppError(
          'EVIDENCE_OWNER_INVALID',
          'الملف المرفق لا ينتمي إلى مساحة تخزين مؤسستك',
          400,
        );
      }
      const evidence = await prisma.$transaction(async (tx) => {
        const created = await tx.complianceEvidence.create({
          data: {
            institutionId,
            ownerType: input.ownerType,
            ownerId: input.ownerId,
            titleAr: input.titleAr,
            binaryObjectId: input.binaryObjectId ?? null,
            documentRef: input.documentRef ?? null,
            fileUrl: input.fileUrl ?? null,
            description: input.description ?? null,
            uploadedById: req.user!.id,
          },
        });
        await audit(tx, req.user!.id, institutionId, 'evidence.create', 'ComplianceEvidence', created.id, {
          ownerType: input.ownerType, ownerId: input.ownerId,
        });
        return created;
      });
      res.status(201).json({ data: evidence });
    } catch (e) {
      next(e);
    }
  },
);

export default router;
