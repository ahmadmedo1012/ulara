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
          },
        })
      : null;
    if (!found) throw AppError.notFound('لا توجد شهادة بهذا الرمز');
    res.set('Cache-Control', 'no-store');
    res.json({ data: { ...found, type: 'ATTENDANCE', status: found.revokedAt ? 'REVOKED' : 'VALID' } });
  } catch (e) { next(e); }
});

export default router;
