/**
 * r352 — the institutional query hooks: one family, the same
 * conventions the rest of the app uses (hooks/useInstitutions.ts):
 *
 *  · Query keys live under ['inst', …] and are institution-scoped by
 *    appending the scope segment LAST (withInstitutionScope) so a
 *    context switch re-keys everything and existing prefix
 *    invalidations keep working.
 *  · Catalogs (session-level, not institution-scoped) ride their own
 *    ['inst-catalog', …] family.
 *  · Mutations invalidate only their own family.
 *  · Toast feedback stays at PAGE call sites (context-specific Arabic
 *    copy); hooks never toast.
 */
import { CancelledError, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useMemo } from 'react';
import { useAuthStore, useInstitutionScope } from '../../stores/auth.store';
import { withInstitutionScope } from '../../lib/queryClient';
import * as instApi from '../../lib/institutional/api';
import { mayReadRegister } from '../../lib/institutional/registerRead';
import type { ID, LearnerProfileRow, Paged } from '../../lib/institutional/types';
import { LEARNER_CATEGORY_LABELS } from '../../lib/institutional/labels';

/* ── the generic institution-scoped list hook ───────────────────── */

/**
 * Paged, institution-scoped list. `path`-based (the api functions are
 * passed whole so the seam stays mockable in tests exactly like the
 * rest of the app's hooks).
 */
function useInstList<T>(
  key: readonly unknown[],
  fetcher: (params: Record<string, unknown>) => Promise<Paged<T>>,
  params: Record<string, unknown> = {},
  options: { checkScopeOnRefetch?: boolean; enabled?: boolean } = {},
) {
  const scope = useInstitutionScope();
  const scopeIsCurrent = () => scope !== null && useAuthStore.getState().currentInstitution?.id === scope;
  return useQuery({
    queryKey: withInstitutionScope(['inst', ...key, params], scope),
    queryFn: (context) => {
      // Refetch and scheduled retries can bypass `enabled`. Cancel the
      // actual retryer for this key so it reverts to idle, without sending
      // previous-institution criteria under the newly selected session.
      if (options.checkScopeOnRefetch && (!scopeIsCurrent() || options.enabled === false || context.signal.aborted)) {
        void context.client.cancelQueries({ queryKey: context.queryKey, exact: true });
        throw new CancelledError({ revert: true });
      }
      return fetcher(params);
    },
    placeholderData: (prev) => prev,
    // A live predicate blocks ordinary invalidation before React rekeys.
    enabled: options.enabled !== false && (options.checkScopeOnRefetch ? scopeIsCurrent : scope !== null),
  });
}

/** Institution-scoped single-record / aggregate fetch. */
function useInstItem<T>(
  key: readonly unknown[],
  fetcher: () => Promise<T>,
  enabled = true,
) {
  const scope = useInstitutionScope();
  return useQuery({
    queryKey: withInstitutionScope(['inst', ...key], scope),
    queryFn: fetcher,
    enabled: enabled && scope !== null,
  });
}


/** The standard mutation dispatcher: ONE useMutation whose fn runs
 * the named endpoint then invalidates the family. Builds the stable
 * per-endpoint callers every module uses (bundle diet, r352 — the
 * previous hand-rolled object-of-N-useMutation wrappers are gone).
 *
 * Usage: const m = useInstActions(['councils'], { create: api.createCouncil });
 *        await m.create(input);            // typed (input) => Promise<T>
 */
export function useInstActions<M extends Record<string, (input: never) => Promise<unknown>>>(
  family: readonly unknown[],
  endpoints: M,
  /** Sibling ['inst', ...] families invalidated in the same success
   * transaction (e.g. the capabilities surface also invalidates
   * 'my-permissions' — a grant to SELF changes the effective set
   * immediately and the 30s staleTime would otherwise hide it). */
  extraFamilies: readonly (readonly unknown[])[] = [],
): { [K in keyof M]: (input: Parameters<M[K]>[0]) => Promise<Awaited<ReturnType<M[K]>>> } {
  const qc = useQueryClient();
  const mutation = useMutation({
    mutationFn: async (job: { fn: (input: never) => Promise<unknown>; input: never }) => {
      const out = await job.fn(job.input);
      qc.invalidateQueries({ queryKey: ['inst', ...family] });
      for (const f of extraFamilies) {
        qc.invalidateQueries({ queryKey: ['inst', ...f] });
      }
      return out;
    },
  });
  const mutate = mutation.mutateAsync;
  const bound = useMemo(() => {
    const out: Record<string, (input: never) => Promise<unknown>> = {};
    for (const key of Object.keys(endpoints)) {
      out[key] = (input: never) => mutate({ fn: endpoints[key]!, input });
    }
    return out;
  }, [endpoints, mutate]);
  return bound as { [K in keyof M]: (input: Parameters<M[K]>[0]) => Promise<Awaited<ReturnType<M[K]>>> };
}

/* ── catalogs (session-level, cached long — they are seed data) ──── */

const CATALOG_STALE = 10 * 60_000;

export function useInstitutionTypes() {
  return useQuery({
    queryKey: ['inst-catalog', 'institution-types'],
    queryFn: instApi.listInstitutionTypes,
    staleTime: CATALOG_STALE,
  });
}

export function useAuthorities() {
  return useQuery({
    queryKey: ['inst-catalog', 'authorities'],
    queryFn: instApi.listAuthorities,
    staleTime: CATALOG_STALE,
  });
}

export function useCredentialTypes() {
  return useQuery({
    queryKey: ['inst-catalog', 'credential-types'],
    queryFn: instApi.listCredentialTypes,
    staleTime: CATALOG_STALE,
  });
}

export function usePositionTemplates() {
  return useQuery({
    queryKey: ['inst-catalog', 'position-templates'],
    queryFn: instApi.listPositionTemplates,
    staleTime: CATALOG_STALE,
  });
}

export function useCriteriaSets() {
  return useQuery({
    queryKey: ['inst-catalog', 'criteria-sets'],
    queryFn: instApi.listCriteriaSets,
    staleTime: CATALOG_STALE,
  });
}

/* ── capabilities & identity (the server's own word) ────────────── */

/**
 * The caller's effective capability set in the CURRENT institution
 * context — the server merges membership-role defaults, unit-grant
 * role defaults and explicit grants/revokes (contract §12). The UI
 * gates WRITE controls on this and NOTHING else.
 */
export function useMyCapabilities() {
  const scope = useInstitutionScope();
  return useQuery({
    queryKey: withInstitutionScope(['inst', 'my-permissions'], scope),
    queryFn: instApi.getMyPermissions,
    enabled: scope !== null,
    staleTime: 30_000,
    select: (p) => ({
      ...p,
      has: (cap: string) => p.capabilities.includes(cap),
      mayRead: (cap: string) => mayReadRegister(p, cap),
    }),
  });
}

export function useMyInstitutionProfile() {
  const scope = useInstitutionScope();
  return useQuery({
    queryKey: withInstitutionScope(['inst', 'profile'], scope),
    queryFn: instApi.getMyInstitutionProfile,
    enabled: scope !== null,
    staleTime: 60_000,
    select: (r) => r.institution,
  });
}

export function useMyUnitCapabilities() {
  const scope = useInstitutionScope();
  return useQuery({
    queryKey: withInstitutionScope(['inst', 'my-unit-capabilities'], scope),
    queryFn: instApi.getMyUnitCapabilities,
    enabled: scope !== null,
  });
}

/* ── org units ──────────────────────────────────────────────────── */

export function useOrgUnits(params: Record<string, unknown>) {
  return useInstList(['org-units'], instApi.listOrgUnits, params);
}

export function useOrgUnitTree() {
  return useInstItem(['org-units', 'tree'], instApi.getOrgUnitTree);
}

export function useOrgUnit(id: ID | null) {
  return useInstItem(['org-units', 'detail', id], () => instApi.getOrgUnit(id!), id !== null);
}


/* ── people ─────────────────────────────────────────────────────── */

export function usePeople(params: Record<string, unknown>) {
  return useInstList(['people'], instApi.listPeople, params);
}

export function useAttendancePeople(params: { q?: string; page: number; limit: number; status: 'ACTIVE' }) {
  return useInstList(['people', 'attendance'], instApi.listPeople, params, { checkScopeOnRefetch: true });
}

export function usePerson(id: ID | null) {
  return useInstItem(['people', 'detail', id], () => instApi.getPerson(id!), id !== null);
}



/* ── appointments ───────────────────────────────────────────────── */

export function useAppointments(params: Record<string, unknown>, options?: { checkScopeOnRefetch?: boolean }) {
  return useInstList(['appointments'], instApi.listAppointments, params, options);
}

/** The standalone appointment record (the detail route): person +
 * position + unit summary relations from the wire. */
export function useAppointment(id: ID | null) {
  return useInstItem(['appointments', 'detail', id], () => instApi.getAppointment(id!), id !== null);
}


/* ── the generalized learner register ───────────────────────────── */

/** The canonical learner register (STUDENT + TRAINEE, account
 * optional — the enrollment/award pickers source from here, not the
 * legacy /admin/students platform-profiles surface). */
export function useLearners(params: Record<string, unknown>) {
  return useInstList(['learners'], instApi.listLearners, params);
}

/** The three write pickers need all eligible learners, not the first browse page. */
export function useActiveLearnerOptions(enabled: boolean) {
  const scope = useInstitutionScope();
  const scopeIsCurrent = () => scope !== null && useAuthStore.getState().currentInstitution?.id === scope;
  return useQuery({
    // A closed picker has no observer on the walking key, so leaving the
    // form can cancel an unfinished traversal instead of starting more pages.
    queryKey: withInstitutionScope(['inst', 'learners', enabled ? 'active-picker' : 'picker-idle'], scope),
    enabled: () => enabled && scopeIsCurrent(),
    retry: false,
    queryFn: async ({ signal, client, queryKey }) => {
      const assertScope = () => {
        if (signal.aborted || !scopeIsCurrent()) {
          void client.cancelQueries({ queryKey, exact: true });
          throw new CancelledError({ revert: true });
        }
      };
      const learners = new Map<ID, LearnerProfileRow>();
      let first: { limit: number; total: number; totalPages: number } | undefined;
      for (let page = 1; ; page += 1) {
        assertScope();
        const result = await instApi.listLearners({ status: 'ACTIVE', page, limit: 100 });
        assertScope();
        const meta = result?.meta;
        if (!Array.isArray(result?.data) || !meta || meta.page !== page
          || !Number.isSafeInteger(meta.limit) || meta.limit < 1 || meta.limit > 100
          || !Number.isSafeInteger(meta.total) || meta.total < 0
          || !Number.isSafeInteger(meta.totalPages) || meta.totalPages !== Math.max(1, Math.ceil(meta.total / meta.limit))
          || meta.totalPages < page || result.data.length !== Math.min(meta.limit, meta.total - (page - 1) * meta.limit)
          || (first && (meta.limit !== first.limit || meta.total !== first.total || meta.totalPages !== first.totalPages))) {
          throw new Error('Invalid active learner pagination');
        }
        // Do not extend or truncate a walk midstream if the server changed
        // its paging window. Retry is safer than offering a partial roster.
        first ??= meta;
        const priorSize = learners.size;
        for (const row of result.data) {
          if (!row?.id) throw new Error('Invalid learner row');
          learners.set(row.id, row);
        }
        const legitimatelyEmpty = page === 1 && meta.total === 0 && result.data.length === 0;
        if (learners.size - priorSize !== result.data.length || (learners.size === priorSize && !legitimatelyEmpty)) {
          throw new Error('Active learner pagination did not advance');
        }
        if (page === first.totalPages) return [...learners.values()];
      }
    },
    select: (learners) => learners.map((row) => ({
      value: row.id,
      label: `${row.fullNameAr} — ${LEARNER_CATEGORY_LABELS[row.category]} (${row.learnerNumber})`,
    })),
  });
}

/* ── councils & meetings ────────────────────────────────────────── */

export function useCouncils(params: Record<string, unknown>) {
  return useInstList(['councils'], instApi.listCouncils, params);
}

export function useCouncil(id: ID | null) {
  return useInstItem(['councils', 'detail', id], () => instApi.getCouncil(id!), id !== null);
}

export function useMeetings(councilId: ID | null, params: { page: number; limit: number }) {
  // Share the mutation family so new/updated meetings don't leave cached ledger pages stale.
  return useInstList(['meetings', 'council', councilId], () => instApi.listMeetings(councilId!, params), params,
    { checkScopeOnRefetch: true, enabled: councilId !== null });
}

export function useMeeting(id: ID | null) {
  return useInstItem(['meetings', 'detail', id], () => instApi.getMeeting(id!), id !== null);
}



/* ── programs, terms, enrollments, placements ───────────────────── */

export function useTerms() {
  return useInstItem(['terms'], instApi.listTerms);
}

export function usePrograms(params: Record<string, unknown>) {
  return useInstList(['programs'], instApi.listPrograms, params);
}

/** Active program choices are loaded only for the open equipment dialog. */
export function useEquipmentProgramOptions(page: number, search: string, open: boolean) {
  return useInstList(['programs', 'equipment-options'], instApi.listPrograms, {
    page, limit: 100, q: search || undefined, status: 'ACTIVE',
  }, { enabled: open, checkScopeOnRefetch: true });
}

/** Students' enrollment and credential dialogs intentionally retain the unfiltered program catalog. */
export function useStudentProgramOptions(page: number, search: string, open: boolean) {
  return useInstList(['programs', 'student-options'], instApi.listPrograms, {
    page, limit: 100, q: search || undefined,
  }, { enabled: open, checkScopeOnRefetch: true });
}

export function useProgram(id: ID | null) {
  return useInstItem(['programs', 'detail', id], () => instApi.getProgram(id!), id !== null);
}

export function useVersionCourses(versionId: ID | null) {
  return useInstItem(['programs', 'version-courses', versionId], () =>
    instApi.listVersionCourses(versionId!), versionId !== null);
}


export function useEnrollments(params: Record<string, unknown>) {
  return useInstList(['enrollments'], instApi.listEnrollments, params);
}


export function usePlacements(params: Record<string, unknown>) {
  return useInstList(['placements'], instApi.listPlacements, params);
}


/* ── credentials ────────────────────────────────────────────────── */

export function useCredentials(params: Record<string, unknown>) {
  return useInstList(['credentials'], instApi.listCredentials, params);
}


/* ── compliance ─────────────────────────────────────────────────── */

export function useAccreditations(params: Record<string, unknown>) {
  return useInstList(['accreditations'], instApi.listAccreditations, params);
}


export function useLicenses(params: Record<string, unknown>) {
  return useInstList(['licenses'], instApi.listLicenses, params);
}


export function useInspections(params: Record<string, unknown>) {
  return useInstList(['inspections'], instApi.listInspections, params);
}


export function useFindings(params: Record<string, unknown>) {
  return useInstList(['findings'], instApi.listFindings, params);
}


export function useSelfAssessments(params: Record<string, unknown>) {
  return useInstList(['self-assessments'], instApi.listSelfAssessments, params);
}


export function useEvidence(params: Record<string, unknown>) {
  return useInstList(['evidence'], instApi.listEvidence, params, { checkScopeOnRefetch: true });
}


/* ── facilities & equipment ─────────────────────────────────────── */

export function useFacilities(params: Record<string, unknown>) {
  return useInstList(['facilities'], instApi.listFacilities, params);
}

export function useFacility(id: ID | null) {
  return useInstItem(['facilities', 'detail', id], () => instApi.getFacility(id!), id !== null);
}

export function useEquipment(params: Record<string, unknown>, enabled = true) {
  return useInstList(['equipment'], instApi.listEquipment, params, { enabled });
}

export function useWorkOrders(params: Record<string, unknown>) {
  return useInstList(['work-orders'], instApi.listWorkOrders, params, { checkScopeOnRefetch: true });
}

export function useReservations(params: Record<string, unknown>) {
  return useInstList(['reservations'], instApi.listReservations, params, { checkScopeOnRefetch: true });
}

export function useSafetyIncidents(params: Record<string, unknown>) {
  return useInstList(['safety-incidents'], instApi.listSafetyIncidents, params, { checkScopeOnRefetch: true });
}






/* ── research ───────────────────────────────────────────────────── */

export function useResearchProjects(params: Record<string, unknown>) {
  return useInstList(['research'], instApi.listResearchProjects, params);
}

/** Separate cache and live scope guard for the optional output-project selector. */
export function useResearchProjectOptions(params: { q?: string | undefined; page: number; limit: number }, enabled: boolean) {
  return useInstList(['research', 'output-project-options'], instApi.listResearchProjects, params, { enabled, checkScopeOnRefetch: true });
}

export function useResearchProject(id: ID | null) {
  return useInstItem(['research', 'detail', id], () => instApi.getResearchProject(id!), id !== null);
}

export function useResearchOutputs(params: Record<string, unknown>) {
  return useInstList(['research-outputs'], instApi.listResearchOutputs, params);
}


/* ── scoped capability grants (admin surface) ───────────────────── */

export function useUserUnitCapabilities(userId: ID | null, institutionId: ID | null) {
  const scope = useInstitutionScope();
  return useQuery({
    // Scope-keyed like every institutional read — a context switch
    // re-keys the admin's view of the target user's grants.
    queryKey: withInstitutionScope(['inst', 'user-unit-capabilities', userId], scope),
    queryFn: () => instApi.listUserUnitCapabilities(userId!, institutionId!),
    enabled: scope !== null && !!userId && !!institutionId,
  });
}

/** Grant/revoke mutations for the admin capabilities surface. Beyond
 * the target user's grant rows, the success transaction invalidates
 * the caller's OWN grants and effective capabilities — a grant to
 * SELF must be visible immediately (the 30s staleTime would otherwise
 * hide it), and revocations change the effective set on the next
 * server resolution. */
export function useUnitCapabilityActions() {
  return useInstActions(
    ['user-unit-capabilities'],
    {
      grant: (i: { userId: string; input: Parameters<typeof instApi.grantUnitCapability>[1] }) =>
        instApi.grantUnitCapability(i.userId, i.input),
      revoke: (i: { id: string }) => instApi.revokeUnitCapability(i.id),
    },
    [['my-unit-capabilities'], ['my-permissions']],
  );
}


/* ── r360 F4 — the audit trail (r359 A4's route) ─────────────────── */

/** GET /institutional/audit-logs — the paged, institution-scoped
 * trail (AUDIT_BROWSE-gated on the server; the 403 rides the page's
 * honest states). Params are the route's own filter contract. */
export function useAuditLogs(params: {
  q?: string; action?: string; entityType?: string; entityId?: string;
  actorId?: string; from?: string; to?: string; page?: number; limit?: number;
}) {
  const scope = useInstitutionScope();
  return useQuery({
    queryKey: withInstitutionScope(['inst', 'audit-logs', params], scope),
    queryFn: () => instApi.getAuditLogs(params),
    enabled: scope !== null,
    placeholderData: (prev) => prev,
  });
}
