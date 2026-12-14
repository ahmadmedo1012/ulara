// permissions.ts — r153c domain split of ../useResources.ts (permissions / governance domain.)
// VERBATIM move: every query key, staleTime, enabled condition,
// placeholderData and invalidation is byte-identical to the
// original sections; the public surface is frozen by the barrel.

import { useQuery } from '@tanstack/react-query';
import { api, unwrap } from '../../lib/api';
import { useInstitutionScope } from '../../stores/auth.store';
import { withInstitutionScope } from '../../lib/queryClient';
import type { AppRole } from '../../stores/auth.store';

// ════════════════════════════════════════════════════════════════
//  Academic intelligence + governance + exams + social
// ════════════════════════════════════════════════════════════════

// ── Permissions / governance ──────────────────────────────────
/* r416 (role-workspaces audit): the union mirrors the SERVER's full
 * Capability enum (prisma/schema.prisma) — 29 keys, not 17. The 12
 * r352 institutional capabilities were real before this change: the
 * backend grants them by default to ADMIN, the institutional workspace
 * gates every write on them, and POST /admin/users/:id/permissions
 * accepts any enum value — but the only capability editor rendered 17
 * rows, so the other 12 could be held, enforced and 403'd against
 * without ever being visible, let alone grantable/revocable from the
 * matrix that claims to edit them. `Record<AppCapability, …>` maps keep
 * the compile-time guarantee: a future enum growth is a type error
 * until it is labelled and domained here. */
export type AppCapability =
  | 'RESEARCH_GRADE_OWN' | 'RESEARCH_GRADE_ANY' | 'RESEARCH_PUBLISH'
  | 'EXAMS_AUTHOR' | 'EXAMS_MODERATE' | 'EXAMS_TAKE'
  | 'CURRICULUM_EDIT_OWN' | 'CURRICULUM_EDIT_ANY'
  | 'USERS_MANAGE' | 'ROLES_ASSIGN' | 'TEACHERS_VERIFY'
  | 'QUALITY_VIEW' | 'QUALITY_REPORT'
  | 'ANNOUNCE_PLATFORM' | 'ANNOUNCE_FACULTY'
  | 'COMPETITIONS_RUN' | 'EVENTS_RUN'
  // r352 — the institutional-core capabilities (grantable, gated and
  // audited server-side since r352; visible + editable here since r416).
  | 'ORG_STRUCTURE_MANAGE' | 'PEOPLE_MANAGE' | 'APPOINTMENTS_MANAGE'
  | 'COUNCILS_MANAGE' | 'PROGRAMS_MANAGE' | 'CREDENTIALS_MANAGE'
  | 'ACCREDITATION_MANAGE' | 'QUALITY_INTERNAL_MANAGE'
  | 'FACILITIES_MANAGE' | 'RESEARCH_PROJECTS_MANAGE'
  | 'UNIT_CAPABILITIES_ASSIGN' | 'AUDIT_BROWSE';

interface MyPermissions {
  // Same wire truth as MyProfile.role (15-c P1-4): the backend echoes
  // req.user.role raw, OWNER included.
  role: AppRole;
  capabilities: AppCapability[];
  roleDefaults: AppCapability[];
}
export function useMyPermissions() {
  const inst = useInstitutionScope();
  return useQuery({
    queryKey: withInstitutionScope(['me', 'permissions'], inst),
    queryFn: ({ signal }) => unwrap<MyPermissions>(api.get('/me/permissions', { signal }))
  });
}
