/** Dated run sessions from GET /me/sessions. Weekly timetable slots are not in it. */
import { useQuery } from '@tanstack/react-query';
import { api, unwrap } from '../lib/api';
import { queryClient, withInstitutionScope } from '../lib/queryClient';
import { useInstitutionScope } from '../stores/auth.store';

export interface UpcomingSession {
  id: string;
  offeringId: string;
  courseCode: string;
  courseName: string;
  term: string;
  startsAt: string;
  endsAt: string;
  room: string | null;
  facilityName: string | null;
  link: string | null;
  topic: string | null;
  trainerName: string | null;
  as: 'TRAINER' | 'LEARNER';
  /** A cancelled session stays in the feed so its day's weekly slot stays hidden. */
  status?: string;
}

const NONE: UpcomingSession[] = [];

export function useUpcomingSessions(as: UpcomingSession['as']) {
  const scope = useInstitutionScope();
  const q = useQuery(
    {
      queryKey: withInstitutionScope(['me', 'sessions'], scope),
      queryFn: ({ signal }) => unwrap<UpcomingSession[]>(api.get('/me/sessions', { signal })),
      enabled: scope !== null,
      staleTime: 60_000,
    },
    queryClient,
  );
  return {
    sessions: Array.isArray(q.data) ? q.data.filter((s) => s.as === as) : NONE,
    isLoading: q.isLoading,
    isError: q.isError,
    error: q.error,
    refetch: q.refetch,
  };
}
