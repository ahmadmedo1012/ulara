import type { Request } from 'express';
import { AppError } from '../../lib/errors.js';

/** For the role and capability gates: the same answer the institution checks give. */
export const lostContext = (req: Request): AppError | undefined =>
  req.membershipLost
    ? new AppError('INSTITUTION_CONTEXT_INVALID', 'عضوية المؤسسة غير نشطة أو غير صالحة', 403)
    : undefined;
