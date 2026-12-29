import { prisma } from '../db.js';
import { getGovernanceScope } from './governance.js';

/**
 * What an institution kind may do that universities may not. Keyed by the
 * InstitutionType code. An unclassified institution gets nothing.
 */
export const PROVIDER_KIND_CODES: ReadonlySet<string> = new Set(['VOCATIONAL_TRAINING_CENTER', 'PRIVATE_TRAINING_PROVIDER']);

/**
 * May this actor create a course with no department here? Provider kinds only,
 * and never a faculty-scoped admin. The create route and the form's flag share it.
 */
export async function mayOmitDepartment(actorId: string, institutionId: string): Promise<boolean> {
  const institution = await prisma.institution.findUnique({
    where: { id: institutionId },
    select: { kind: { select: { code: true } } },
  });
  return allowsDepartmentlessCourses(institution?.kind?.code) && !(await getGovernanceScope(actorId));
}

/** Training providers have no faculties, so a course needs no department. */
export function allowsDepartmentlessCourses(kindCode: string | null | undefined): boolean {
  return !!kindCode && PROVIDER_KIND_CODES.has(kindCode);
}

/** Certificates of attendance are a provider feature; universities award through credentials. */
export function issuesRunCertificates(kindCode: string | null | undefined): boolean {
  return !!kindCode && PROVIDER_KIND_CODES.has(kindCode);
}
