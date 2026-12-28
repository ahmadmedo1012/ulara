/**
 * What an institution kind may do that universities may not. Keyed by the
 * InstitutionType code. An unclassified institution gets nothing.
 */
const PROVIDER_KIND_CODES: ReadonlySet<string> = new Set(['VOCATIONAL_TRAINING_CENTER']);

/** Training providers have no faculties, so a course needs no department. */
export function allowsDepartmentlessCourses(kindCode: string | null | undefined): boolean {
  return !!kindCode && PROVIDER_KIND_CODES.has(kindCode);
}
