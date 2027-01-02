/** A training provider's run report, and a learner giving up an approved seat. */
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api, unwrap } from '../../lib/api';
import { useInstitutionScope } from '../../stores/auth.store';
import { withInstitutionScope } from '../../lib/queryClient';

/** One row of GET /offerings/runs/report (training providers only). */
export interface RunReportRow {
  id: string;
  term: string;
  capacity: number;
  startsAt: string | null;
  endsAt: string | null;
  runStatus: 'DRAFT' | 'OPEN' | 'CLOSED' | 'CANCELLED' | null;
  course: { id: string; code: string; name: string };
  teacher: string | null;
  enrolled: number;
  sessions: number;
  rollsTaken: number;
  attendance: { late: number; absent: number; unmarked: number; ratePct: number | null };
}
interface RunReportPage {
  data: RunReportRow[];
  meta: { page: number; totalPages: number; total: number };
}

export function useRunReport(page: number) {
  const inst = useInstitutionScope();
  return useQuery({
    // Under ['admin','courses'], so editing a run from the report refreshes it.
    queryKey: withInstitutionScope(['admin', 'courses', 'run-report', page], inst),
    queryFn: async ({ signal }) => (await api.get<RunReportPage>('/offerings/runs/report', { params: { page, limit: 20 }, signal })).data,
  });
}

export function useWithdrawSeat() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (applicationId: string) => unwrap(api.post(`/applications/${applicationId}/withdraw`)),
    // The seat leaves courses, schedule and dashboard too. Refetch after a
    // refusal as well: it means the screen is stale.
    onSettled: () => qc.invalidateQueries(),
  });
}
