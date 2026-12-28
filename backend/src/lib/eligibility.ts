/**
 * Who may take a seat or teach a run in ONE institution. The same
 * "a membership lowers, never raises" rule as the session role.
 */
import { Role } from '@prisma/client';
import { effectiveRole } from './effective-role.js';

const roleIn = (accountRole: Role, institutionId: string, membershipRole: Role): Role =>
  effectiveRole(accountRole, institutionId, [{ institutionId, role: membershipRole }]);

/** Student accounts as before; anyone else only through a membership that makes them a student there. */
export function mayLearnIn(accountRole: Role, membershipRole: Role | undefined): boolean {
  if (accountRole === Role.STUDENT) return true;
  // The membership itself must say STUDENT: effectiveRole also answers STUDENT
  // as a least-privilege fallback (a TEACHER account with an ADMIN membership),
  // and that does not make the person a learner.
  return membershipRole === Role.STUDENT && accountRole !== Role.OWNER;
}

export function mayTeachIn(accountRole: Role, institutionId: string, membershipRole: Role): boolean {
  return roleIn(accountRole, institutionId, membershipRole) === Role.TEACHER;
}
