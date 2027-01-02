/** Self-enrolment in course runs: the learner asks, the institution's admin decides. */
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api, unwrap } from '../../lib/api';
import { useInstitutionScope } from '../../stores/auth.store';
import { withInstitutionScope } from '../../lib/queryClient';

export type ApplicationStatus = 'PENDING' | 'WAITLISTED' | 'APPROVED' | 'REJECTED' | 'CANCELLED';

export interface RunSummary {
  runStatus?: string | null;
  id: string;
  term: string;
  capacity: number;
  startsAt: string | null;
  endsAt: string | null;
  registrationClosesAt: string | null;
  deliveryMode: 'IN_PERSON' | 'ONLINE' | 'HYBRID' | null;
  priceMillimes: number | null;
  course: { code: string; name: string };
}
export interface OpenRun extends RunSummary {
  full: boolean;
  enrolled: boolean;
  application: { id: string; status: ApplicationStatus } | null;
}
export interface MyApplication {
  id: string;
  offeringId: string;
  status: ApplicationStatus;
  position: number | null;
  canWithdraw?: boolean;
  offering: RunSummary;
}
interface QueuedApplication {
  id: string;
  status: 'PENDING' | 'WAITLISTED';
  student: { id: string; firstName: string; lastName: string; email: string };
}

const MINE = ['applications'] as const;

export function useOpenRuns() {
  const inst = useInstitutionScope();
  return useQuery({
    queryKey: withInstitutionScope([...MINE, 'open'], inst),
    queryFn: ({ signal }) => unwrap<OpenRun[]>(api.get('/applications/runs', { signal })),
  });
}
export function useMyApplications() {
  const inst = useInstitutionScope();
  return useQuery({
    queryKey: withInstitutionScope([...MINE, 'mine'], inst),
    queryFn: ({ signal }) => unwrap<MyApplication[]>(api.get('/applications/me', { signal })),
  });
}
function useLearnerMutation<T, R>(mutationFn: (input: T) => Promise<R>) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn,
    // Refetch after a refusal too: it usually means the screen is stale.
    onSettled: () => qc.invalidateQueries({ queryKey: MINE }),
  });
}
export function useApply() {
  return useLearnerMutation((offeringId: string) => unwrap<{ status: ApplicationStatus }>(api.post('/applications', { offeringId })));
}
export function useCancelApplication() {
  return useLearnerMutation((id: string) => unwrap(api.post(`/applications/${id}/cancel`)));
}

const queueKey = (offeringId: string) => ['admin', 'courses', 'applications', offeringId] as const;
export function useRunApplications(offeringId: string) {
  const inst = useInstitutionScope();
  return useQuery({
    queryKey: withInstitutionScope(queueKey(offeringId), inst),
    queryFn: ({ signal }) => unwrap<QueuedApplication[]>(api.get('/applications', { params: { offeringId }, signal })),
  });
}
export function useDecideApplication() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, decision }: { id: string; decision: 'approve' | 'reject' }) =>
      unwrap(api.post(`/applications/${id}/${decision}`)),
    // The queue and the run's seat count both move.
    onSettled: () => qc.invalidateQueries({ queryKey: ['admin', 'courses'] }),
  });
}
