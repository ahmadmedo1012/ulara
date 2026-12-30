import { Router } from 'express';
import type { Request } from 'express';
import { Role } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '../../db.js';
import { env } from '../../env.js';
import { authMiddleware } from '../middleware/auth.js';
import { requireRole } from '../middleware/requireRole.js';
import { createRouteLimiter } from '../middleware/rateLimit.js';
import { validate } from '../validate.js';
import { cursorPaginationSchema, pageWindow, pageResult } from '../../lib/pagination.js';
import { AppError } from '../../lib/errors.js';
import { hashPassword } from '../../lib/password.js';
import {
  parseCsv,
  parseBulkStudentCsv,
  generateTempPassword,
  type BulkImportResultRow,
} from '../../lib/bulk-import.js';
import {
  assertNotLastActiveOwner,
  assertWithinScope,
  buildScopedUserWhere,
  getGovernanceScope,
  loadGovernanceTarget,
  lockActiveOwnerRows,
  requiresLastOwnerGuard,
} from '../../lib/governance.js';
import { resolveCallerInstitutionScope, institutionContextRequiredError } from '../../lib/profile-scoping.js';
// r323 B4 — the demo cohort sweep («حذف بيانات العرض»): the registrar's
// one-action removal of the @demo.ulara.ly pilot sample.
import { demoCohortStats, removeDemoCohort } from '../../modules/users/demo-cohort.js';
// r359 A4 — request idempotency (bulk-import commit is side-effectful).
import { idempotencyMiddleware } from '../middleware/idempotency.js';

const router = Router();
router.use(authMiddleware);

// ── r323 B4 — the demo cohort (نطاق demo.ulara.ly فقط) ──────────
// GET  /users/demo-cohort  — the confirm-dialog preview (count + the
//                            activity that would go with them)
// DELETE /users/demo-cohort — the ordered sweep (one transaction;
//                             never touches a non-demo account)
router.get(
  '/demo-cohort',
  requireRole(Role.ADMIN, Role.OWNER),
  async (_req, res, next) => {
    try {
      res.json({ data: await demoCohortStats(prisma) });
    } catch (e) { next(e); }
  },
);

router.delete(
  '/demo-cohort',
  requireRole(Role.ADMIN, Role.OWNER),
  createRouteLimiter({ windowMs: 60_000, max: 3 }),
  async (_req, res, next) => {
    try {
      const deleted = await removeDemoCohort(prisma);
      res.json({ data: { deleted } });
    } catch (e) { next(e); }
  },
);

// ── List users (admin only) ──────────────────────────────────────
/*
 * r444 (offset→cursor lane): the platform roster joins the keyset
 * contract (the r395 pattern, additive — the admin-extras/owner/
 * permissions/institutional slices already ride it): without `?cursor=`
 * the window is byte-identical (same skip/take, same meta, no
 * nextCursor); with it, the walk is stable under NEW rows arriving at
 * the head of a createdAt-desc feed — an offset window would skip/dup
 * rows between pages exactly then. The id tiebreaker in the orderBy
 * makes the cursor position deterministic for rows filed in the same
 * second. The role filter + the governance/institution scope belts keep
 * riding both modes.
 */
router.get(
  '/',
  requireRole(Role.ADMIN, Role.OWNER),
  validate(cursorPaginationSchema.extend({ role: z.nativeEnum(Role).optional() }), 'query'),
  async (req, res, next) => {
    try {
      const { page, limit, cursor, q, role } = req.query as unknown as {
        page: number;
        limit: number;
        cursor?: string;
        q?: string;
        role?: Role;
      };
      // Faculty governance scope: a scoped ADMIN only ever sees the
      // users of their own faculty (OWNER / unscoped ADMIN =
      // university-wide). The filter mirrors the write guards below —
      // what you cannot govern, you do not list.
      // r179 (phase-5): an ADMIN/QUALITY caller MUST hold a DB-verified
      // institution context (403 INSTITUTION_CONTEXT_REQUIRED without
      // one — the legacy null-scope platform-wide listing for a
      // contextless institutional admin is gone); the list is pinned
      // to that institution. OWNER keeps the platform-wide view.
      const scopeFacultyId = await getGovernanceScope(req.user!.id);
      const institutionScope =
        req.user!.role === Role.ADMIN || req.user!.role === Role.QUALITY
          ? await resolveCallerInstitutionScope(req.user!.id, req.user!.institutionId)
          : null;
      if (
        (req.user!.role === Role.ADMIN || req.user!.role === Role.QUALITY) &&
        !institutionScope
      ) {
        throw institutionContextRequiredError();
      }
      const where = buildScopedUserWhere(scopeFacultyId, {
        ...(role ? { role } : {}),
        ...(q
          ? {
              OR: [
                { email: { contains: q, mode: 'insensitive' as const } },
                { firstName: { contains: q, mode: 'insensitive' as const } },
                { lastName: { contains: q, mode: 'insensitive' as const } },
              ],
            }
          : {}),
      }, institutionScope);
      const [data, total] = await Promise.all([
        prisma.user.findMany({
          where,
          ...pageWindow({ page, limit, cursor }),
          orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
          select: {
            id: true,
            email: true,
            role: true,
            firstName: true,
            lastName: true,
            avatarColor: true,
            avatarInitials: true,
            isActive: true,
            createdAt: true,
          },
        }),
        prisma.user.count({ where }),
      ]);
      const paged = pageResult(data, { page, limit, cursor }, total);
      res.json({ data: paged.rows, meta: paged.meta });
    } catch (e) {
      next(e);
    }
  },
);

// ── r359 A4 — bulk EXPORT (the import's twin) ─────────────────────
// GET /users/export?role=&format=csv|json — ADMIN/OWNER, the SAME
// tenant + faculty governance scope as the list above (what you cannot
// govern, you do not export). Bounded: at most 10,000 rows (the cap is
// stated in the response headers — a larger institution pages through
// the regular list API). CSV is UTF-8 WITH BOM so Excel renders Arabic
// names correctly; json returns the rows as-is.
export const EXPORT_MAX_ROWS = 10_000;

const exportQuerySchema = z.object({
  role: z.nativeEnum(Role).optional(),
  format: z.enum(['csv', 'json']).default('csv'),
});

router.get(
  '/export',
  requireRole(Role.ADMIN, Role.OWNER),
  validate(exportQuerySchema, 'query'),
  createRouteLimiter({ windowMs: 60_000, max: 3 }),
  async (req, res, next) => {
    try {
      const { role, format } = req.query as unknown as { role?: Role; format: 'csv' | 'json' };
      // Identical scope discipline to GET /users (faculty governance +
      // verified institution context; OWNER = platform-wide).
      const scopeFacultyId = await getGovernanceScope(req.user!.id);
      const institutionScope =
        req.user!.role === Role.ADMIN || req.user!.role === Role.QUALITY
          ? await resolveCallerInstitutionScope(req.user!.id, req.user!.institutionId)
          : null;
      if (
        (req.user!.role === Role.ADMIN || req.user!.role === Role.QUALITY) &&
        !institutionScope
      ) {
        throw institutionContextRequiredError();
      }
      const where = buildScopedUserWhere(
        scopeFacultyId,
        { ...(role ? { role } : {}) },
        institutionScope,
      );

      const rows = await prisma.user.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        take: EXPORT_MAX_ROWS + 1,
        select: {
          id: true,
          email: true,
          role: true,
          firstName: true,
          lastName: true,
          isActive: true,
          emailVerifiedAt: true,
          createdAt: true,
          memberships: { select: { institutionId: true, role: true, isActive: true } },
          studentProfiles: { select: { universityId: true }, take: 1 },
        },
      });
      const truncated = rows.length > EXPORT_MAX_ROWS;
      const bounded = truncated ? rows.slice(0, EXPORT_MAX_ROWS) : rows;

      const stamp = new Date().toISOString().slice(0, 10);
      res.setHeader('X-Export-Rows', String(bounded.length));
      if (truncated) res.setHeader('X-Export-Truncated', 'true');

      if (format === 'json') {
        res.setHeader('Content-Disposition', `attachment; filename="ulara-users-${stamp}.json"`);
        res.json({ data: bounded, meta: { total: bounded.length, truncated } });
        return;
      }

      // CSV: BOM + header row; memberships flatten to `inst:role` pairs.
      const header = ['id', 'email', 'role', 'firstName', 'lastName', 'universityId', 'isActive', 'emailVerified', 'createdAt', 'memberships'];
      const escape = (v: unknown): string => {
        const s = v === null || v === undefined ? '' : String(v);
        // NOTE: the regex lives behind an `=` (not a bare `return /…/`) —
        // the OpenAPI generator's source scanner treats a `/` after a
        // word as division, and a `return /…/.test(…)` shape would eat
        // the wrong span (its string-skipper would swallow a paren).
        const needsQuoting = /[",\n]/.test(s);
        return needsQuoting ? `"${s.replace(/"/g, '""')}"` : s;
      };
      const lines = [header.join(',')];
      for (const r of bounded) {
        lines.push(
          [
            r.id,
            r.email,
            r.role,
            r.firstName,
            r.lastName,
            r.studentProfiles[0]?.universityId ?? '',
            r.isActive ? '1' : '0',
            r.emailVerifiedAt ? '1' : '0',
            r.createdAt.toISOString(),
            r.memberships.map((m) => `${m.institutionId}:${m.role}${m.isActive ? '' : ':inactive'}`).join(';'),
          ]
            .map(escape)
            .join(','),
        );
      }
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename="ulara-users-${stamp}.csv"`);
      res.send(`\uFEFF${lines.join('\n')}\n`);
    } catch (e) {
      next(e);
    }
  },
);

// ── Get a user (self or admin) ───────────────────────────────────
router.get('/:id', async (req, res, next) => {
  try {
    const id = req.params.id!;
    const actor = req.user!;
    const isPrivileged = actor.role === Role.ADMIN || actor.role === Role.OWNER;
    if (!isPrivileged && actor.id !== id) {
      throw AppError.forbidden();
    }
    // Explicit allow-list select: the previous destructure-rest strip
    // leaked account-security metadata (failedLoginCount, lockedUntil,
    // emailVerifiedAt) through this shape. Profile rows carry no
    // secrets and are part of the self/admin view contract.
    // r179 (phase-5): profiles are per-membership and the projection
    // is FAIL-CLOSED — an ADMIN/QUALITY caller reading a TARGET needs
    // their DB-verified institution context, and the target must hold
    // an ACTIVE membership in it (404 otherwise — never leak a foreign
    // institution's user existence). An institutional self-read needs
    // the same context (which profile? — 403 without one). OWNER may
    // pass ?institution=<slug> (validated to exist, 404 otherwise) for
    // an explicit platform view; a contextless OWNER view simply
    // carries no profile (never a oldest-profile guess).
    const actorIsInstitutional =
      actor.role === Role.STUDENT ||
      actor.role === Role.TEACHER ||
      actor.role === Role.ADMIN ||
      actor.role === Role.QUALITY;
    let profileInstitution: string | null;
    if (actorIsInstitutional) {
      profileInstitution = await resolveCallerInstitutionScope(actor.id, actor.institutionId);
      if (!profileInstitution) throw institutionContextRequiredError();
    } else {
      // OWNER (the only remaining role): explicit ?institution= slug or
      // an honest no-profile platform view.
      const slug =
        typeof req.query.institution === 'string' && req.query.institution.trim().length > 0
          ? req.query.institution.trim()
          : null;
      if (slug) {
        const institution = await prisma.institution.findUnique({
          where: { slug },
          select: { id: true, status: true },
        });
        if (!institution || institution.status !== 'ACTIVE') {
          throw AppError.notFound('المؤسسة غير موجودة');
        }
        profileInstitution = institution.id;
      } else {
        profileInstitution = null;
      }
    }
    // A privileged ADMIN/QUALITY reading a TARGET: the target must be a
    // member of the caller's institution (404 — don't leak existence).
    // Self-reads skip this: the caller's own membership just resolved.
    if (
      actor.id !== id &&
      (actor.role === Role.ADMIN || actor.role === Role.QUALITY) &&
      profileInstitution
    ) {
      const targetMembership = await prisma.membership.findFirst({
        where: {
          userId: id,
          institutionId: profileInstitution,
          isActive: true,
          institution: { status: 'ACTIVE' },
        },
        select: { id: true },
      });
      if (!targetMembership) throw AppError.notFound();
    }
    const user = await prisma.user.findUnique({
      where: { id },
      select: {
        id: true,
        email: true,
        role: true,
        firstName: true,
        lastName: true,
        avatarColor: true,
        avatarInitials: true,
        isActive: true,
        createdAt: true,
        studentProfiles: {
          where: profileInstitution
            ? { institutionId: profileInstitution }
            : { id: { in: [] } },
          take: 1,
          orderBy: { createdAt: 'asc' },
          select: {
            universityId: true,
            facultyId: true,
            departmentId: true,
            year: true,
            gpa: true,
            totalXp: true,
            level: true,
          },
        },
        teacherProfiles: {
          where: profileInstitution
            ? { membership: { institutionId: profileInstitution } }
            : { id: { in: [] } },
          take: 1,
          orderBy: { createdAt: 'asc' },
          select: {
            specialty: true,
            rank: true,
            departmentId: true,
            department: { select: { facultyId: true } },
            bio: true,
            position: true,
            verifiedAt: true,
          },
        },
      },
    });
    if (!user) throw AppError.notFound();

    // Singular wire keys (the FE contract) off the resolved rows.
    const studentProfile = user.studentProfiles[0] ?? null;
    const teacherProfile = user.teacherProfiles[0] ?? null;

    // Faculty governance scope — a scoped ADMIN cannot read
    // out-of-faculty users (self-view is never scope-checked).
    if (isPrivileged && actor.id !== id) {
      const scopeFacultyId = await getGovernanceScope(actor.id);
      assertWithinScope(scopeFacultyId, {
        role: user.role,
        studentFacultyId: studentProfile?.facultyId ?? null,
        teacherFacultyId: teacherProfile?.department?.facultyId ?? null,
      });
    }

    res.json({
      data: {
        ...user,
        studentProfiles: undefined,
        teacherProfiles: undefined,
        studentProfile,
        teacherProfile,
      },
    });
  } catch (e) {
    next(e);
  }
});

// ── Update profile (self or admin) ───────────────────────────────
const patchSchema = z
  .object({
    firstName: z.string().trim().min(1).max(60).optional(),
    lastName: z.string().trim().min(1).max(60).optional(),
    avatarColor: z.string().regex(/^#[0-9A-Fa-f]{6}$/).optional(),
    isActive: z.boolean().optional(),
  })
  .strict();

type PatchBody = z.infer<typeof patchSchema>;

router.patch('/:id', validate(patchSchema), async (req, res, next) => {
  try {
    const id = req.params.id!;
    const actor = req.user!;
    const isPrivileged = actor.role === Role.ADMIN || actor.role === Role.OWNER;
    if (!isPrivileged && actor.id !== id) throw AppError.forbidden();
    const data: Partial<PatchBody> = { ...(req.body as PatchBody) };
    if (!isPrivileged) delete data.isActive; // only admins/owner toggle active
    // Self-deactivation guard — an ADMIN/OWNER who deactivates their own
    // account instantly loses the ability to undo it (the API requires an
    // active privileged account to re-activate). The OWNER user-management
    // route has the same guard; this is the ADMIN-facing path.
    if (data.isActive === false && id === actor.id) {
      throw AppError.forbidden('لا يمكنك تعطيل حسابك الخاص');
    }

    // Pre-load the target: a clean 404 (an update on a missing id
    // surfaces as P2025) plus the context the governance guards need.
    // r179 (phase-5): an ADMIN/QUALITY caller's DB-verified institution
    // context is REQUIRED (403 without one) and scopes the target's
    // faculty association (their profile in THAT institution); the
    // target must also hold an ACTIVE membership in the caller's
    // institution (403 otherwise — a cross-institution write).
    // OWNER passes null: their governance decisions never depend on
    // the faculty-scope predicate (university-wide by definition).
    const callerInstitution =
      actor.role === Role.ADMIN || actor.role === Role.QUALITY
        ? await resolveCallerInstitutionScope(actor.id, actor.institutionId)
        : null;
    if ((actor.role === Role.ADMIN || actor.role === Role.QUALITY) && !callerInstitution) {
      throw institutionContextRequiredError();
    }
    if (isPrivileged && actor.id !== id && callerInstitution) {
      const targetMembership = await prisma.membership.findFirst({
        where: {
          userId: id,
          institutionId: callerInstitution,
          isActive: true,
          institution: { status: 'ACTIVE' },
        },
        select: { id: true },
      });
      if (!targetMembership) {
        throw AppError.forbidden('هذا المستخدم ليس عضواً في مؤسستك');
      }
    }
    const target = await loadGovernanceTarget(id, callerInstitution);
    if (!target) throw AppError.notFound('المستخدم غير موجود');
    // Holding a seat in an institution does not put the platform owner under its admin.
    if (target.role === Role.OWNER && actor.role !== Role.OWNER && actor.id !== id) {
      throw AppError.forbidden('حساب مالك المنصة لا يغيّره إلا مالك');
    }

    if (isPrivileged && actor.id !== id) {
      // Faculty governance scope — a scoped ADMIN cannot modify
      // out-of-faculty users (profile, status or otherwise).
      const scopeFacultyId = await getGovernanceScope(actor.id);
      assertWithinScope(scopeFacultyId, target);
    }

    // Plain profile edits are routine; only status moves are
    // governance-relevant and get the guard + audit treatment.
    if (data.isActive === undefined) {
      const user = await prisma.user.update({
        where: { id },
        data,
        select: { id: true, firstName: true, lastName: true, avatarColor: true, isActive: true },
      });
      return res.json({ data: user });
    }

    // Status change by a privileged actor (self-deactivation is
    // impossible here — the guard above rejected it; non-privileged
    // actors never carry isActive at all).
    //
    // Never deactivate the last active OWNER (governance lockout —
    // OWNER is invitation-only), revoke the target's refresh tokens
    // immediately on deactivation, and write the STATUS_CHANGE audit
    // row — all inside one transaction, mirroring the OWNER path
    // including its FOR UPDATE owner-row lock (audit 15-b P1-1: a
    // plain guard count is a read that row locks never block under
    // Read-Committed, so this ADMIN path must take the same lock the
    // OWNER console does or the two surfaces can race each other into
    // a zero-active-OWNER lockout).
    const deactivatesOwner = requiresLastOwnerGuard({
      targetRole: target.role,
      newIsActive: data.isActive,
    });
    const updated = await prisma.$transaction(async (tx) => {
      if (deactivatesOwner) {
        await lockActiveOwnerRows(tx);
        await assertNotLastActiveOwner(id, tx);
      }
      const u = await tx.user.update({
        where: { id },
        data: {
          ...data,
          // tokenVersion bump on deactivation kills the target's
          // outstanding refresh tokens outright instead of waiting for
          // the isActive re-check on their next refresh.
          ...(data.isActive === false ? { tokenVersion: { increment: 1 } } : {}),
        },
        select: { id: true, firstName: true, lastName: true, avatarColor: true, isActive: true },
      });
      await tx.auditLog.create({
        data: {
          action: 'STATUS_CHANGE',
          resourceType: 'User',
          resourceId: id,
          userId: actor.id,
          metadata: { isActive: data.isActive },
        },
      });
      return u;
    });

    res.json({ data: updated });
  } catch (e) {
    next(e);
  }
});

// ── r323 B3.1: bulk student import (CSV) ───────────────────────────
// The registrar pastes or uploads a class list CSV; the platform
// validates it against the REAL institution (faculty/department name
// resolution, existing emails/reg-numbers), then commits the whole
// cohort in one transaction and returns the printable temp-password
// sheet. Pure parsing/validation lives in lib/bulk-import.ts; this
// section owns the DB truth. OWNER callers without an institution
// context MUST pass an explicit institutionId (fail-closed — no
// platform-wide import guess).

const bulkImportLimiter = createRouteLimiter({ limit: 5 });

const bulkImportBodySchema = z.object({
  csv: z.string().min(1).max(512 * 1024),
  institutionId: z.string().min(1).max(64).optional(),
});

/** Resolve the import's institution: ADMIN → verified context (403
 *  without one); OWNER → the explicit body institutionId, verified
 *  ACTIVE. A scoped-ADMIN's faculty scope never narrows the import —
 *  registration is institution-wide by construction (reg-numbers are
 *  institution-scoped), matching the register route's own behavior. */
async function resolveBulkImportInstitution(
  req: Request,
  bodyInstitutionId?: string,
): Promise<string> {
  if (req.user!.role === Role.ADMIN) {
    const scope = await resolveCallerInstitutionScope(req.user!.id, req.user!.institutionId);
    if (scope === null) throw institutionContextRequiredError();
    return scope;
  }
  if (typeof bodyInstitutionId !== 'string' || bodyInstitutionId.length === 0) {
    throw AppError.badRequest('حدّد المؤسسة التي سيُستورد إليها الطلاب');
  }
  const institution = await prisma.institution.findFirst({
    where: { id: bodyInstitutionId, status: 'ACTIVE' },
    select: { id: true },
  });
  if (!institution) throw AppError.badRequest('المؤسسة المحددة غير موجودة أو غير نشطة');
  return institution.id;
}

/** Name→id resolution for one faculty/department pair (trimmed,
 *  case-insensitive; Arabic names dominate so a plain match first,
 *  then a case-insensitive fallback). Null = unknown → the row errors. */
async function resolveFacultyDepartment(
  institutionId: string,
  facultyName: string,
  departmentName: string,
): Promise<{ facultyId: string; departmentId: string } | { error: string }> {
  const faculty = await prisma.faculty.findFirst({
    where: { institutionId, OR: [{ name: facultyName }, { name: { equals: facultyName, mode: 'insensitive' } }] },
    select: { id: true, name: true },
  });
  if (!faculty) return { error: `الكلية «${facultyName}» غير موجودة في المؤسسة` };
  const department = await prisma.department.findFirst({
    where: {
      facultyId: faculty.id,
      OR: [{ name: departmentName }, { name: { equals: departmentName, mode: 'insensitive' } }],
    },
    select: { id: true },
  });
  if (!department) return { error: `القسم «${departmentName}» غير موجود في كلية «${faculty.name}»` };
  return { facultyId: faculty.id, departmentId: department.id };
}

/** One CSV → planned rows against the DB (shared by preview + commit).
 *  OK rows carry the RESOLVED facultyId/departmentId so the commit
 *  never re-resolves names inside the transaction (one truth, one hop). */
async function planBulkImport(csv: string, institutionId: string) {
  const parsed = parseBulkStudentCsv(parseCsv(csv));
  if ('fileError' in parsed) return { fileError: parsed.fileError as string };

  const resultRows: (BulkImportResultRow & { facultyId?: string; departmentId?: string })[] = [];
  // Batch existence checks: emails are globally unique; reg-numbers are
  // institution-scoped. Two `findMany`s beat 2N round trips.
  const emails = parsed.rows.map((r) => r.email);
  const universityIds = parsed.rows.map((r) => r.universityId);
  const [existingUsers, existingProfiles] = await Promise.all([
    prisma.user.findMany({ where: { email: { in: emails } }, select: { email: true } }),
    prisma.studentProfile.findMany({
      where: { institutionId, universityId: { in: universityIds } },
      select: { universityId: true },
    }),
  ]);
  const existingEmailSet = new Set(existingUsers.map((u) => u.email.toLowerCase()));
  const existingRegSet = new Set(existingProfiles.map((p) => p.universityId));

  for (const row of parsed.rows) {
    const dbError =
      existingEmailSet.has(row.email)
        ? 'البريد الإلكتروني مسجل مسبقاً في المنصة'
        : existingRegSet.has(row.universityId)
          ? 'الرقم الجامعي مسجل مسبقاً في هذه المؤسسة'
          : null;
    if (dbError !== null) {
      resultRows.push({ line: row.line, status: 'error', message: dbError, email: row.email, universityId: row.universityId });
      continue;
    }
    const chain = await resolveFacultyDepartment(institutionId, row.faculty, row.department);
    if ('error' in chain) {
      resultRows.push({ line: row.line, status: 'error', message: chain.error, email: row.email, universityId: row.universityId });
      continue;
    }
    resultRows.push({
      line: row.line,
      status: 'ok',
      firstName: row.firstName,
      lastName: row.lastName,
      email: row.email,
      universityId: row.universityId,
      faculty: row.faculty,
      department: row.department,
      year: row.year,
      facultyId: chain.facultyId,
      departmentId: chain.departmentId,
    });
  }

  return {
    rows: resultRows,
    summary: {
      total: resultRows.length,
      ok: resultRows.filter((r) => r.status === 'ok').length,
      error: resultRows.filter((r) => r.status === 'error').length,
      rowErrors: parsed.errors,
    },
  };
}

router.post(
  '/bulk-import/preview',
  bulkImportLimiter,
  requireRole(Role.ADMIN, Role.OWNER),
  validate(bulkImportBodySchema, 'body'),
  async (req, res, next) => {
    try {
      const { csv, institutionId } = req.body as { csv: string; institutionId?: string };
      const inst = await resolveBulkImportInstitution(req, institutionId);
      const plan = await planBulkImport(csv, inst);
      res.json({ data: plan });
    } catch (e) {
      next(e);
    }
  },
);

router.post(
  '/bulk-import/commit',
  bulkImportLimiter,
  requireRole(Role.ADMIN, Role.OWNER),
  // r359 A4 — AFTER auth (the key scope is the user); a network retry
  // returns the stored response instead of re-importing.
  idempotencyMiddleware(),
  validate(bulkImportBodySchema, 'body'),
  async (req, res, next) => {
    try {
      const { csv, institutionId } = req.body as { csv: string; institutionId?: string };
      const inst = await resolveBulkImportInstitution(req, institutionId);
      const plan = await planBulkImport(csv, inst);
      if ('fileError' in plan) throw AppError.badRequest(plan.fileError);
      const okRows = plan.rows.filter((r) => r.status === 'ok');
      if (okRows.length === 0) {
        throw AppError.badRequest('لا توجد صفوف صالحة للاستيراد — صحّح الأخطاء في العرض المسبق');
      }

      // One transaction: the cohort lands whole or not at all — a
      // half-created class is the worst possible registrar outcome.
      const created = await prisma.$transaction(async (tx) => {
        const sheet: { name: string; email: string; universityId: string; tempPassword: string }[] = [];
        for (const row of okRows) {
          const tempPassword = generateTempPassword();
          const passwordHash = await hashPassword(tempPassword);
          const user = await tx.user.create({
            data: {
              email: row.email!,
              passwordHash,
              role: Role.STUDENT,
              firstName: row.firstName!,
              lastName: row.lastName!,
            },
            select: { id: true },
          });
          const membership = await tx.membership.create({
            data: { userId: user.id, institutionId: inst, role: Role.STUDENT, isActive: true },
            select: { id: true },
          });
          await tx.studentProfile.create({
            data: {
              userId: user.id,
              membershipId: membership.id,
              institutionId: inst,
              universityId: row.universityId!,
              facultyId: row.facultyId!,
              departmentId: row.departmentId!,
              year: row.year ?? 1,
            },
          });
          await tx.auditLog.create({
            data: {
              action: 'BULK_IMPORT',
              resourceType: 'User',
              resourceId: user.id,
              userId: req.user!.id,
              institutionId: inst,
              metadata: { email: row.email, universityId: row.universityId },
            },
          });
          sheet.push({
            name: `${row.firstName} ${row.lastName}`,
            email: row.email!,
            universityId: row.universityId!,
            tempPassword,
          });
        }
        return sheet;
      });

      res.status(201).json({
        data: {
          created: created.length,
          sheet: created,
          skipped: plan.summary.error,
        },
      });
    } catch (e) {
      next(e);
    }
  },
);

// ── r323 B3.2: the registrar's manual one-time reset link ─────────
// When no mail provider is configured (or the address bounces), the
// registrar mints a one-time reset link HERE and hands it to the
// student in person (copy + print). Same token service, same TTL,
// same single-use CAS as the email flow; the mint is audit-logged.
/**
 * A reset link is the account itself, so holding the ADMIN role is not enough.
 * The platform OWNER may mint for anyone. An institution admin may mint only
 * for a student or teacher who belongs to their institution and to no other,
 * inside their faculty if they are scoped to one.
 */
async function assertMayMintResetLink(
  actor: { id: string; role: Role; institutionId: string | null },
  targetId: string,
): Promise<void> {
  if (actor.role === Role.OWNER) return;
  const callerInstitution = await resolveCallerInstitutionScope(actor.id, actor.institutionId);
  if (!callerInstitution) throw institutionContextRequiredError();
  const account = await prisma.user.findUnique({
    where: { id: targetId },
    select: { role: true, memberships: { where: { isActive: true }, select: { institutionId: true, role: true } } },
  });
  // Another institution's account reads as absent.
  if (!account?.memberships.some((m) => m.institutionId === callerInstitution)) {
    throw AppError.notFound('المستخدم غير موجود أو غير نشط');
  }
  const ordinary = (role: Role) => role === Role.STUDENT || role === Role.TEACHER;
  if (!ordinary(account.role) || !account.memberships.every((m) => ordinary(m.role))) {
    throw AppError.forbidden('لا يمكن إصدار رابط لحساب إداري — يستعيد صاحبه كلمة المرور بنفسه');
  }
  if (account.memberships.some((m) => m.institutionId !== callerInstitution)) {
    throw AppError.forbidden('هذا الحساب مرتبط بمؤسسة أخرى — يستعيد صاحبه كلمة المرور بنفسه');
  }
  const target = await loadGovernanceTarget(targetId, callerInstitution);
  if (!target) throw AppError.notFound('المستخدم غير موجود أو غير نشط');
  assertWithinScope(await getGovernanceScope(actor.id), target);
}

router.post(
  '/:id/reset-link',
  requireRole(Role.ADMIN, Role.OWNER),
  // r393 B3: mints a live password-reset credential for another account —
  // a per-actor bound limits abuse of a compromised admin session.
  createRouteLimiter({ windowMs: 60_000, max: 10 }),
  async (req, res, next) => {
    try {
      await assertMayMintResetLink(req.user!, req.params.id!);
      // Mobile sends no Origin. In production a localhost link would be handed out as if it worked.
      const origin =
        typeof req.headers.origin === 'string' && /^https?:\/\/[^/]+/.test(req.headers.origin)
          ? req.headers.origin
          : (env.APP_ORIGIN ?? (env.NODE_ENV === 'production' ? null : 'http://localhost:5173'));
      // Before minting, so a refusal leaves any earlier link usable.
      if (!origin) {
        throw new AppError('INTERNAL', 'تعذّر إنشاء الرابط: عنوان المنصّة غير مضبوط على الخادم. راجع مشرف المنصّة.', 503);
      }
      const { mintResetTokenForUser } = await import('../../modules/auth/password-reset.service.js');
      const token = await mintResetTokenForUser(req.params.id!, req.user!.id);
      const url = `${origin.replace(/\/+$/, '')}/auth/reset-password?token=${encodeURIComponent(token)}`;
      res.status(201).json({
        data: {
          url,
          expiresInMinutes: 30,
          note: 'رابط صالح لمرة واحدة ولثلاثين دقيقة — سلّمه للطالب مباشرة ولا تخزّنه',
        },
      });
    } catch (e) {
      next(e);
    }
  },
);

export default router;
