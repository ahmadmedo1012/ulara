/**
 * May this caller read an institution register (research, equipment)? Mirrors
 * the server's requireInstitutionRead, for hiding sections that would answer
 * 403. A membership only lowers the token's role; capabilities from
 * GET /me/permissions already follow the lowered role.
 */
export function mayReadRegister(
  me: { role: string; membershipRole: string | null; capabilities: string[] },
  cap: string,
): boolean {
  if (me.role === "OWNER") return true;
  const lowered = me.membershipRole !== null && me.membershipRole !== me.role && me.role !== "ADMIN";
  const effective = lowered ? "STUDENT" : (me.membershipRole ?? me.role);
  if (effective === "ADMIN" || effective === "QUALITY") return true;
  return me.capabilities.includes(cap);
}

/** Hidden while permissions load; a failed load leaves the section to report its own error. */
export function registerShown(
  caps: { data?: { mayRead?: (cap: string) => boolean }; isError?: boolean },
  cap: string,
): boolean {
  return caps.data ? (caps.data.mayRead?.(cap) ?? true) : !!caps.isError;
}
