/** Wording that differs between a university and a training provider. */
import { useQuery } from '@tanstack/react-query';
import { api, unwrap } from '../lib/api';
import { queryClient, withInstitutionScope } from '../lib/queryClient';
import { useInstitutionScope } from '../stores/auth.store';

/* The server's PROVIDER_KIND_CODES (backend/src/lib/institution-capabilities.ts). */
const PROVIDER_KINDS = ['VOCATIONAL_TRAINING_CENTER', 'PRIVATE_TRAINING_PROVIDER'];

/** `passive` reads the answer the shell already fetched without asking again,
 *  for a screen whose own requests must be the only ones. */
export function useTenantWords({ passive = false } = {}) {
  const scope = useInstitutionScope();
  // Same key and shape as useMyInstitutionProfile, so the two share one read.
  // The client is passed in so a page rendered without a provider still works.
  const kind = useQuery(
    {
      queryKey: withInstitutionScope(['inst', 'profile'], scope),
      queryFn: ({ signal }) => unwrap<{ institution: { kind?: { code?: string } | null } }>(api.get('/institutions/me/profile', { signal })),
      enabled: !passive && scope !== null,
      staleTime: 60_000,
    },
    queryClient,
  ).data?.institution?.kind?.code;
  // Until the kind is known, and for every other kind, the wording stays as it was.
  const provider = kind !== undefined && PROVIDER_KINDS.includes(kind);
  return {
    provider,
    students: provider ? 'المتدرّبون' : 'طلاب الجامعة',
    learning: provider ? 'التدريب' : 'التعلّم الجامعي',
    /** Goes straight before a teacher's name: «د. » is a university habit. */
    title: provider ? '' : 'د. ',
  };
}
