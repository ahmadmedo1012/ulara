import { Role } from '@prisma/client';

/**
 * The role a session acts with: the MEMBERSHIP role, but never more than the
 * account allows. Role changes made before membership sync left memberships
 * behind (a demoted admin can still hold an ADMIN membership), so a membership
 * alone must not raise anyone. Only an ADMIN account may act with a different
 * membership role; any other disagreement gives STUDENT.
 *
 * OWNER is a platform identity and is never read from a membership. Before a
 * context is chosen, memberships that disagree give STUDENT. An account with no
 * active membership keeps its account role.
 */
export const effectiveRole = (
  accountRole: Role,
  institutionId: string | null,
  memberships: readonly { institutionId: string; role: Role }[],
): Role => {
  if (accountRole === Role.OWNER) return Role.OWNER;
  const within = (role: Role): Role =>
    role !== Role.OWNER && (role === accountRole || accountRole === Role.ADMIN) ? role : Role.STUDENT;
  if (institutionId) {
    const own = memberships.find((m) => m.institutionId === institutionId);
    return own ? within(own.role) : Role.STUDENT;
  }
  const [first, ...rest] = memberships.map((m) => within(m.role));
  if (!first) return accountRole;
  return rest.every((role) => role === first) ? first : Role.STUDENT;
};
