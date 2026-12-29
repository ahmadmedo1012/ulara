import type { RequestHandler } from 'express';
import { Role, type Capability } from '@prisma/client';
import { assertCapability, assertCapabilityIn } from '../../lib/permissions.js';
import { AppError } from '../../lib/errors.js';
import { effectiveRole } from '../../lib/effective-role.js';
import { applyMembershipRole, mayBeLowered } from './currentRole.js';

/**
 * Allow only users that have any of the listed capabilities.
 * Use AFTER `authMiddleware`.
 *
 * r178 (multi-institution): when the caller's session carries an
 * institution context (req.user.institutionId from the token's `inst`
 * claim), the check runs WITH it — institution-scoped UserPermission
 * grants for that institution AND platform-global grants both apply.
 * Contextless sessions keep the global-only semantics.
 */
export const requireCapability =
  (...caps: Capability[]): RequestHandler =>
  async (req, _res, next) => {
    if (!req.user) return next(AppError.unauthenticated());
    try {
      if (mayBeLowered(req)) await applyMembershipRole(req);
      const { id, role, institutionId } = req.user;
      if (institutionId) {
        await assertCapabilityIn(id, role, institutionId, ...caps);
      } else {
        await assertCapability(id, role, ...caps);
      }
      next();
    } catch (e) {
      next(e);
    }
  };

/**
 * Read guard for the institutional registers (people, learners, credentials,
 * compliance, councils, safety). Institution membership alone is not enough:
 * these rows carry personal and internal data.
 *
 * Allowed: an ADMIN or QUALITY membership of THIS institution (the roles the
 * web and mobile workspaces admit), the platform OWNER, or anyone holding one
 * of the module's manage capabilities. Capabilities are resolved from the
 * MEMBERSHIP role, so an admin elsewhere who is only a student here gets
 * nothing. Use AFTER `requireInstitution`.
 */
export const requireInstitutionRead =
  (...caps: Capability[]): RequestHandler =>
  async (req, _res, next) => {
    if (!req.user || !req.membership) return next(AppError.unauthenticated());
    const { institutionId } = req.membership;
    // A membership left ADMIN by an old demotion must not open the registers.
    const role = effectiveRole(req.user.role, institutionId, [req.membership]);
    if (req.user.role === Role.OWNER || role === Role.ADMIN || role === Role.QUALITY) return next();
    try {
      await assertCapabilityIn(req.user.id, role, institutionId, ...caps);
      next();
    } catch (e) {
      next(e);
    }
  };
