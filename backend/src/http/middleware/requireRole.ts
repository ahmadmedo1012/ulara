import type { RequestHandler } from 'express';
import type { Role } from '@prisma/client';
import { AppError } from '../../lib/errors.js';
import { lostContext } from './lostContext.js';

/** Allow only specific roles. Use AFTER `authMiddleware`. */
export const requireRole =
  (...roles: Role[]): RequestHandler =>
  (req, _res, next) => {
    if (!req.user) return next(AppError.unauthenticated());
    const lost = lostContext(req);
    if (lost) return next(lost);
    if (!roles.includes(req.user.role)) return next(AppError.forbidden('دورك الحالي لا يتيح الوصول إلى هذا القسم'));
    next();
  };
