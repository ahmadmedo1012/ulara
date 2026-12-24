/** Catalog: institutions, faculties, courses, library, mooc, jobs, labs, leaderboard. */
import { api, ApiError, get, getPaged, post } from "./client";
import type { Book, Faculty, Institution, JobPost, MoocCourse, Paginated } from "./types";

type JobsEnvelope = Paginated<JobPost> & { appliedJobIds?: string[] };
type JobsFeed = { rows: JobPost[]; appliedJobIds: string[] };

export const catalogApi = {
  institutions: () => get<Institution[]>("/institutions"),
  faculties: (institutionSlug?: string) => get<(Faculty & { departments: { id: string; name: string }[] })[]>("/faculties", institutionSlug ? { institutionSlug } : undefined),
  /* r342 t13 — zu-sync retirement: universityFacts (the facts-feed
     route) left with the backend route; the /student/university screen
     went with it (it had no other consumer — its raw call site to the
     facts route was deleted with the screen). */
  libraryBooks: (q?: { page?: number; limit?: number; q?: string }) => getPaged<Book>("/library/books", q),
  borrow: (bookId: string) => post<unknown>("/library/loans", { bookId }),
  returnBook: (loanId: string) => post<unknown>(`/library/loans/${loanId}/return`),
  mooc: (limit = 50) => get<MoocCourse[]>("/mooc", { limit }),
  async jobs(limit = 50): Promise<JobsFeed> {
    // Viewer application IDs live beside `data` and `meta`, not on the rows.
    const body = await api<JobsEnvelope | JobPost[] | null>("/jobs", { method: "GET", query: { limit }, paged: true });
    if (Array.isArray(body)) return { rows: body, appliedJobIds: [] };
    return {
      rows: Array.isArray(body?.data) ? body.data : [],
      appliedJobIds: Array.isArray(body?.appliedJobIds) ? body.appliedJobIds : [],
    };
  },
  applyJob: (jobId: string) => post<unknown>(`/jobs/${jobId}/apply`),
  labs: () => get<{ id: string; name: string; discipline?: string; description?: string | null; iconEmoji?: string | null; experiments?: { id: string; name: string }[] }[]>("/labs"),
  arExperiences: () => get<{ id: string; title: string; type: string; contentUrl?: string | null; description?: string | null }[]>("/ar-experiences"),
  leaderboard: () => get<{ id: string; firstName: string; lastName: string; avatarInitials?: string | null; avatarColor?: string | null; totalXp: number; level: number }[]>("/leaderboard"),
};

export interface CollegeRow {
  id: string;
  slug?: string;
  name: string;
  city?: string | null;
  programsCount?: number;
  studentCount?: number;
  [k: string]: unknown;
}

export interface CollegeLeaderboardRow {
  id: string;
  name: string;
  city: string;
  totalXp: number;
  ranks: { totalXp: number };
}

function isCollegeLeaderboardRow(row: unknown): row is CollegeLeaderboardRow {
  if (typeof row !== "object" || row === null) return false;
  const { id, name, city, totalXp, ranks } = row as Partial<CollegeLeaderboardRow>;
  return typeof id === "string" && id !== ""
    && typeof name === "string" && name.trim() !== ""
    && typeof city === "string"
    && typeof totalXp === "number" && Number.isFinite(totalXp)
    && typeof ranks?.totalXp === "number" && Number.isSafeInteger(ranks.totalXp) && ranks.totalXp > 0;
}

export const collegesApi = {
  list: () => get<CollegeRow[]>("/colleges"),
  leaderboard: async (): Promise<CollegeLeaderboardRow[]> => {
    // The transport removes the outer `data`, not the endpoint's `colleges` key.
    const payload = await get<{ colleges?: unknown } | null>("/colleges/leaderboard");
    const rows = payload?.colleges;
    if (!Array.isArray(rows) || !rows.every(isCollegeLeaderboardRow)) {
      throw new ApiError("BAD_JSON", "استجابة غير صالحة من الخادم", 200);
    }
    return rows;
  },
  detail: (id: string) => get<CollegeRow & { programs?: unknown[]; faculties?: Faculty[]; stats?: Record<string, number> }>(`/colleges/${id}`),
};
