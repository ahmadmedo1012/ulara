/**
 * May this caller read an institution register (research, equipment)? Mirrors
 * the server's requireInstitutionRead, for hiding sections that would answer
 * 403. A membership only lowers the account role. GET /me/permissions reports
 * the account role's defaults, so after lowering only an explicit grant counts.
 */
export function mayReadRegister(
  me: { role: string; membershipRole: string | null; roleDefaults: string[]; capabilities: string[] },
  cap: string,
): boolean {
  if (me.role === 'OWNER') return true;
  const lowered = me.membershipRole !== null && me.membershipRole !== me.role && me.role !== 'ADMIN';
  const effective = lowered ? 'STUDENT' : (me.membershipRole ?? me.role);
  if (effective === 'ADMIN' || effective === 'QUALITY') return true;
  return me.capabilities.includes(cap) && (effective === me.role || !me.roleDefaults.includes(cap));
}
