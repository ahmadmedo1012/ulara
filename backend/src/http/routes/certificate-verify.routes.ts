/** Public check of a certificate code. No sign-in; shows only what the paper shows. */
import { Router } from 'express';
import { prisma } from '../../db.js';
import { AppError } from '../../lib/errors.js';
import { createRouteLimiter } from '../middleware/rateLimit.js';

const router = Router();

router.get('/:code', createRouteLimiter({ limit: 30, windowMs: 60_000 }), async (req, res, next) => {
  try {
    const code = req.params.code!.replace(/[\s-]/g, '').toUpperCase();
    const found = code.length === 16
      ? await prisma.runCertificate.findUnique({
          where: { code },
          select: {
            holderName: true,
            courseName: true,
            institutionName: true,
            runStartsAt: true,
            runEndsAt: true,
            issuedAt: true,
            revokedAt: true,
            institutionId: true,
            standing: true,
          },
        })
      : null;
    if (!found) throw AppError.notFound('لا توجد شهادة بهذا الرمز');
    const { institutionId, standing, ...shown } = found;
    const institution = await prisma.institution.findUnique({ where: { id: institutionId }, select: { status: true } });
    // The snapshot taken at issue: was a licence verified then?
    const licences = (standing as { licenses?: { verifiedAt?: string | null }[] } | null)?.licenses ?? [];
    res.set('Cache-Control', 'no-store');
    res.json({
      data: {
        ...shown,
        type: 'ATTENDANCE',
        status: found.revokedAt ? 'REVOKED' : 'VALID',
        providerSuspended: institution?.status === 'SUSPENDED',
        licenceVerifiedAtIssue: licences.some((l) => !!l.verifiedAt),
      },
    });
  } catch (e) { next(e); }
});

export default router;
