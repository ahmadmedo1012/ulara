/** Self-enrolment in course runs: the learner asks, the institution decides (web hooks/resources/applications). */
import { get, post } from "./client";

export type ApplicationStatus = "PENDING" | "WAITLISTED" | "APPROVED" | "REJECTED" | "CANCELLED";

export interface RunSummary {
  id: string;
  term: string;
  runStatus?: string | null;
  startsAt: string | null;
  registrationClosesAt: string | null;
  deliveryMode: "IN_PERSON" | "ONLINE" | "HYBRID" | null;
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
  offering: RunSummary;
}

export const applicationsApi = {
  openRuns: () => get<OpenRun[]>("/applications/runs"),
  mine: () => get<MyApplication[]>("/applications/me"),
  apply: (offeringId: string) => post<{ status: ApplicationStatus }>("/applications", { offeringId }),
  cancel: (id: string) => post<unknown>(`/applications/${encodeURIComponent(id)}/cancel`),
};
