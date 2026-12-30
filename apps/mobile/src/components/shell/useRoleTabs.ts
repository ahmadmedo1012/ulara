import { useMemo } from "react";
import type { AppRole } from "@/api/types";
import { useInstitutionKind } from "@/features/institutional/queries";
import { ROLE_TABS, type RoleTab } from "./roleTabs";

/* A training centre has trainees, trainers and courses it runs, and no
 * faculties. Only the wording and that one tab differ. */
const PROVIDER_LABELS: Partial<Record<AppRole, Record<string, string>>> = {
  STUDENT: { courses: "دوراتي" },
  TEACHER: { students: "المتدرّبون" },
  ADMIN: { students: "المتدرّبون", teachers: "المدرّبون" },
};
const PROVIDER_HIDDEN: Partial<Record<AppRole, string[]>> = { ADMIN: ["faculties"] };

export function providerTabs(role: AppRole): RoleTab[] {
  return ROLE_TABS[role]
    .filter((tab) => !PROVIDER_HIDDEN[role]?.includes(tab.name))
    .map((tab) => ({ ...tab, label: PROVIDER_LABELS[role]?.[tab.name] ?? tab.label }));
}

/* Until the profile answers: words that are true of both, no faculties yet. */
const PENDING_LABELS: Partial<Record<AppRole, Record<string, string>>> = {
  STUDENT: { courses: "دراستي" },
  TEACHER: { students: "المسجّلون" },
  ADMIN: { students: "المسجّلون", teachers: "المعلّمون" },
};

export function pendingTabs(role: AppRole): RoleTab[] {
  return ROLE_TABS[role]
    .filter((tab) => !PROVIDER_HIDDEN[role]?.includes(tab.name))
    .map((tab) => ({ ...tab, label: PENDING_LABELS[role]?.[tab.name] ?? tab.label }));
}

/** The destinations the bar and the rail show. */
export function useRoleTabs(role: AppRole): RoleTab[] {
  const kind = useInstitutionKind();
  return useMemo(
    () => (kind === undefined ? pendingTabs(role) : kind === "provider" ? providerTabs(role) : ROLE_TABS[role]),
    [kind, role],
  );
}
