import { Role } from '@prisma/client';
import type { RequestHandler } from 'express';
import { verifyAccessToken } from '../../lib/jwt.js';
import { prisma } from '../../db.js';
import { effectiveRole } from '../../lib/effective-role.js';

type Caller = { id: string; role: Role; institutionId: string | null };

/** OWNER is never read from a membership, and STUDENT cannot go lower. */
export const mayBeLowered = (user: Caller): boolean => user.role !== Role.OWNER && user.role !== Role.STUDENT;

/**
 * A token keeps the role it was issued with until it expires. Work out the
 * role from the memberships as they are now, the way a new token would, taking
 * the token's role as the ceiling. It never raises; after a change in the
 * other direction it can stay lower until the token is refreshed.
 */
export async function currentRole({ id, role, institutionId }: Caller): Promise<{ role: Role; lost: boolean }> {
  const memberships = await prisma.membership.findMany({
    where: {
      userId: id,
      isActive: true,
      institution: { status: 'ACTIVE' },
      ...(institutionId ? { institutionId } : {}),
    },
    select: { institutionId: true, role: true },
  });
  return {
    role: effectiveRole(role, institutionId ?? null, memberships),
    // The chosen institution no longer has this caller.
    lost: !!institutionId && memberships.length === 0,
  };
}

/**
 * Mounted once for /api/v1, ahead of the routers: authMiddleware then gives
 * every guard and inline role check the current role. A missing or bad token
 * is left for authMiddleware to answer.
 */
export const membershipRole: RequestHandler = (req, _res, next) => {
  const header = req.header('authorization');
  if (!header?.toLowerCase().startsWith('bearer ')) return next();
  let caller: Caller;
  try {
    const payload = verifyAccessToken(header.slice(7).trim());
    caller = { id: payload.sub, role: payload.role, institutionId: payload.inst };
  } catch {
    return next();
  }
  if (!mayBeLowered(caller)) return next();
  currentRole(caller).then(({ role, lost }) => {
    req.membershipRole = role;
    req.membershipLost = lost;
    next();
  }, next);
};
