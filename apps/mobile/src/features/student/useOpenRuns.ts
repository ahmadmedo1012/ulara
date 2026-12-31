import { useQuery } from "@tanstack/react-query";
import { applicationsApi } from "@/api/applications";
import { useInstitutionScope } from "@/hooks/useInstitutionScope";

export const APPLICATIONS_KEY = ["applications"] as const;

export function useOpenRuns() {
  const scope = useInstitutionScope();
  return useQuery({ queryKey: [...APPLICATIONS_KEY, "open", scope], queryFn: () => applicationsApi.openRuns() });
}

export function useMyApplications() {
  const scope = useInstitutionScope();
  return useQuery({ queryKey: [...APPLICATIONS_KEY, "mine", scope], queryFn: () => applicationsApi.mine() });
}
