/**
 * The audience an announcement card names. A PLATFORM row that carries a
 * scopeId was posted by an institution's admin and reaches that institution
 * only; the platform owner's posts carry none.
 */
const SCOPE_LABEL: Record<string, string> = {
  PLATFORM: "كل المنصة",
  FACULTY: "كلّيّة",
  DEPARTMENT: "قسم",
  OFFERING: "مقرر",
};
const INSTITUTION_LABEL = "كل المؤسّسة";

export function announcementScopeLabel(a: { scope: string; scopeId?: string | null }): string {
  if (a.scope === "PLATFORM" && a.scopeId) return INSTITUTION_LABEL;
  return SCOPE_LABEL[a.scope] ?? a.scope;
}
