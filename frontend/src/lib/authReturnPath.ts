/** Resume only an in-app location recorded by the route guard. */
export function readFromPath(state: unknown): string | null {
  const from = (state as { from?: { pathname?: unknown } } | null)?.from?.pathname;
  return typeof from === 'string' && from.startsWith('/') && !from.startsWith('//') && !from.includes('\\') ? from : null;
}

export function isInstitutionChoiceResume(state: unknown): boolean {
  return (state as { resumeInstitutionChoice?: unknown } | null)?.resumeInstitutionChoice === true;
}
