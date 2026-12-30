/** Admin (registrar) console + governance endpoints. */
import { get, getPaged, post, patch, del, put } from "./client";

export interface AdminStats {
  totalStudents?: number;
  totalTeachers?: number;
  totalCourses?: number;
  totalOfferings?: number;
  totalFaculties?: number;
  totalDepartments?: number;
  totalInstitutions?: number;
  [k: string]: unknown;
}

export interface AdminUserRow {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  role: string;
  isActive?: boolean;
  avatarColor?: string | null;
  avatarInitials?: string | null;
  universityId?: string | null;
  position?: string | null;
  verifiedAt?: string | null;
  memberships?: { institutionId: string; name: string; role: string; isActive: boolean }[];
  [k: string]: unknown;
}

/** GET /admin/users/:id/permissions — the real backend response shape
 *  (permissions.routes.ts: { data: { user, roleDefaults, effective, overrides } }). */
export interface AdminUserPermissions {
  user: {
    id: string;
    email: string;
    role: string;
    firstName: string;
    lastName: string;
    scopeFacultyId: string | null;
    scopeFaculty: { id: string; name: string } | null;
  };
  roleDefaults: string[];
  effective: string[];
  overrides: { id: string; capability: string; grant: boolean; reason: string | null; grantedAt: string }[];
}

export interface RunCompletion {
  minAttendancePct: number | null;
  sessionCount: number;
  blocker: string | null;
  licence: "VERIFIED" | "DECLARED" | "NONE";
  students: {
    studentId: string;
    name: string;
    attendancePct: number;
    eligible: boolean;
    certificate: { id: string; studentId: string; code: string; issuedAt: string } | null;
  }[];
}

export interface NewPerson {
  firstName: string;
  lastName: string;
  email: string;
}

export interface SessionInput {
  startsAt: string;
  endsAt: string;
  trainerId?: string;
  facilityId?: string;
  room?: string;
  link?: string;
  topic?: string;
}

export interface CourseRun {
  id: string;
  term: string;
  capacity: number;
  enrolled: number;
  teacher: string | null;
  runStatus: "DRAFT" | "OPEN" | "CLOSED" | "CANCELLED" | null;
  startsAt: string | null;
  endsAt: string | null;
  deliveryMode: "IN_PERSON" | "ONLINE" | "HYBRID" | null;
  priceMillimes: number | null;
}

export type RunUpdate = Partial<Pick<CourseRun, "runStatus" | "startsAt" | "endsAt" | "deliveryMode" | "priceMillimes" | "capacity">>;

export const adminApi = {
  stats: () => get<AdminStats>("/admin/stats"),
  faculties: (institutionSlug?: string) =>
    get<unknown[]>("/admin/faculties", institutionSlug ? { institutionSlug } : undefined),
  createFaculty: (payload: { institutionId?: string; name: string; city?: string; nameEn?: string; iconEmoji?: string }) =>
    post<unknown>("/admin/faculties", payload),
  createDepartment: (payload: { facultyId: string; name: string }) => post<unknown>("/admin/departments", payload),
  reports: () => get<unknown>("/admin/reports"),
  /** A course's runs, for the staff who manage them. */
  courseRuns: (courseId: string) => get<CourseRun[]>("/offerings/runs", { courseId }),
  runReport: (page: number) => getPaged<RunReportRow>("/offerings/runs/report", { page, limit: 20 }),
  addTrainee: (offeringId: string, person: NewPerson) =>
    post<{ userId: string; created: boolean }>(`/offerings/${offeringId}/trainees`, person),
  addTrainer: (person: NewPerson & { specialty: string }) => post<{ userId: string }>("/offerings/trainers", person),
  /** A one-time, 30-minute link for someone to set their own password. */
  passwordLink: (userId: string) => post<{ url: string }>(`/users/${userId}/reset-link`),
  runCompletion: (offeringId: string) => get<RunCompletion>(`/offerings/${offeringId}/completion`),
  setCompletionRule: (offeringId: string, minAttendancePct: number) =>
    put<unknown>(`/offerings/${offeringId}/completion-rule`, { minAttendancePct }),
  issueCertificates: (offeringId: string, studentIds: string[]) =>
    post<unknown>(`/offerings/${offeringId}/certificates`, { studentIds }),
  revokeCertificate: (offeringId: string, certificateId: string, reason: string) =>
    post<unknown>(`/offerings/${offeringId}/certificates/${certificateId}/revoke`, { reason }),
  updateRun: (offeringId: string, payload: RunUpdate) => patch<unknown>(`/offerings/${offeringId}`, payload),
  createSession: (offeringId: string, payload: SessionInput) => post<{ id: string }>(`/offerings/${offeringId}/sessions`, payload),
  cancelSession: (offeringId: string, sessionId: string) => post<unknown>(`/offerings/${offeringId}/sessions/${sessionId}/cancel`),
  courses: (q?: { page?: number; limit?: number; q?: string; facultyId?: string; institutionSlug?: string }) =>
    getPaged<unknown>("/admin/courses", q),
  createCourse: (payload: { code: string; name: string; nameEn?: string; description?: string; credits?: number; departmentId?: string; iconEmoji?: string; themeColor?: string }) =>
    post<unknown>("/courses", payload),
  updateCourse: (id: string, payload: Record<string, unknown>) => patch<unknown>(`/courses/${id}`, payload),
  deleteCourse: (id: string) => del<void>(`/courses/${id}`),
  createOffering: (payload: { courseId: string; teacherId: string; term: string; room?: string; capacity?: number }) =>
    post<unknown>("/offerings", payload),
  papers: (page = 1, limit = 20) => getPaged<unknown>("/admin/papers", { page, limit }),
  users: (q?: { page?: number; limit?: number; q?: string; role?: string }) =>
    getPaged<AdminUserRow>("/admin/users", { q: q?.q, role: q?.role, page: q?.page, limit: q?.limit ?? 50 }),
  /** Real contract: the permissions payload carries the full target user row
   *  (incl. governance scope) — there is no separate GET /admin/users/:id. */
  permissions: (userId: string) =>
    get<AdminUserPermissions>(`/admin/users/${userId}/permissions`),
  setPermission: (userId: string, payload: { capability: string; grant: boolean; reason?: string }) =>
    post<unknown>(`/admin/users/${userId}/permissions`, payload),
  setScope: (userId: string, scopeFacultyId: string | null) => post<unknown>(`/admin/users/${userId}/scope`, { scopeFacultyId }),
  verifyTeacher: (teacherId: string, payload: { verified: boolean; notes?: string }) =>
    post<unknown>(`/admin/teachers/${teacherId}/verify`, payload),
  positionSuggestions: (teacherId: string) => get<unknown>(`/admin/teachers/${teacherId}/suggestions`),
  setPosition: (teacherId: string, payload: { position: "DEAN" | "ASSOCIATE_DEAN" | "DEPARTMENT_HEAD" | null; positionFacultyId?: string; positionDepartmentId?: string }) =>
    post<unknown>(`/admin/teachers/${teacherId}/position`, payload),
  enrollments: (studentId: string) => get<unknown[]>(`/enrollments`, { studentId }),
  enrollmentOfferings: () => get<unknown[]>("/enrollments/offerings"),
  enroll: (payload: { studentId: string; offeringId: string }) => post<unknown>("/enrollments", payload),
  unenroll: (enrollmentId: string) => del<void>(`/enrollments/${enrollmentId}`),
  /* r342 t13 — zu-sync retirement: syncStatus/syncTrigger (GET /admin/sync,
     POST /admin/sync/trigger) left with the backend routes; the admin sync
     console screen went with them. */
  digital: () => get<unknown>("/admin/digital"),
  bulkPreview: (csv: string, institutionId?: string) => post<unknown>("/users/bulk-import/preview", { csv, institutionId }),
  bulkCommit: (csv: string, institutionId?: string) => post<unknown>("/users/bulk-import/commit", { csv, institutionId }),
  invites: () => get<unknown[]>("/invites"),
  createInvite: (payload: { role: "STUDENT" | "TEACHER"; offeringId?: string; departmentId?: string; facultyId?: string; expiresInDays: number; maxUses: number }) =>
    post<unknown>("/invites", payload),
  deleteInvite: (id: string) => del<void>(`/invites/${id}`),
};

/** One row of GET /offerings/runs/report (training providers only). */
export interface RunReportRow {
  id: string;
  term: string;
  capacity: number;
  startsAt: string | null;
  endsAt: string | null;
  runStatus: CourseRun["runStatus"];
  course: { id: string; code: string; name: string };
  teacher: string | null;
  enrolled: number;
  sessions: number;
  rollsTaken: number;
  attendance: { present: number; late: number; absent: number; excused: number; unmarked: number; ratePct: number | null };
}
