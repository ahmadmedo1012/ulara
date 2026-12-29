import type { Request } from 'express';
import { Role } from '@prisma/client';
import { prisma } from '../../db.js';
import { effectiveRole } from '../../lib/effective-role.js';

/** OWNER is never read from a membership, and STUDENT cannot go lower. */
export const mayBeLowered = (req: Request): boolean =>
  !!req.user?.institutionId && req.user.role !== Role.OWNER && req.user.role !== Role.STUDENT;

/**
 * The token keeps the role it was issued with until it expires. Before a role
 * or capability check, lower it to what the membership allows now, which is
 * what a new token would carry.
 */
export async function applyMembershipRole(req: Request): Promise<void> {
  const user = req.user!;
  const institutionId = user.institutionId!;
  const membership = await prisma.membership.findFirst({
    where: { userId: user.id, institutionId, isActive: true, institution: { status: 'ACTIVE' } },
    select: { institutionId: true, role: true },
  });
  // No active membership: the institution-context checks already refuse it.
  if (membership?.role) user.role = effectiveRole(user.role, institutionId, [membership]);
}
