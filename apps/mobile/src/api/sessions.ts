/** The signed-in person's dated run sessions, as trainer and as learner. */
import { get } from "./client";

export interface MySession {
  id: string;
  offeringId: string;
  courseCode: string;
  courseName: string;
  term: string;
  /** UTC ISO instants. */
  startsAt: string;
  endsAt: string;
  room: string | null;
  facilityName: string | null;
  link: string | null;
  topic: string | null;
  trainerName: string | null;
  as: "TRAINER" | "LEARNER";
}

/** Cancelled sessions are left out by the server; at most 200 rows. */
export const sessionsApi = {
  mine: () => get<MySession[]>("/me/sessions?days=30"),
};
