/** /me + student projection endpoints (student-dashboard.routes + me.routes). */
import { get, getPage, getPaged, patch, post, put } from "./client";
import type { AchievementBadge, MatrixCourse, KnowledgeGap, Loan, ResumeCard, ResearchPaper, Message, AppNotification, AuthUser } from "./types";

export interface StudentDashboard {
  preview?: boolean;
  profile: { year?: number | null; gpa?: number | null; totalXp?: number | null; level?: number | null; facultyName?: string | null; departmentName?: string | null };
  kpi: { courseCount: number; attendancePct: number | null; pendingAssignmentsCount: number; totalXp: number; rank?: number | null; cohortSize?: number | null };
  term: { code: string; startsAt: string; endsAt: string; progressPct: number } | null;
  progress?: { avgEnrollmentProgressPct?: number | null };
  agenda: {
    classes: { id: string; offeringId: string; courseName: string; courseCode: string; startTime: string; endTime: string; room?: string | null; when: "today" | "tomorrow" | string; status?: string | null }[];
    assignments: { id: string; offeringId: string; courseCode?: string; title: string; dueAt: string | null; overdue?: boolean }[];
    live: { id: string; title: string; scheduledAt: string; status?: string }[];
    exams: { id: string; templateId?: string; title: string; openAt?: string | null; closeAt?: string | null }[];
  };
}

interface CalendarCourseEvent {
  id: string;
  offeringId: string;
  courseName: string;
  courseCode: string;
}

export interface StudentCalendarRange {
  /** Inclusive ISO instant; the caller constructs its local civil boundary. */
  from: string;
  /** Inclusive ISO instant, strictly after from and at most 366 days later. */
  to: string;
}

export interface StudentCalendar extends StudentCalendarRange {
  assignments: (CalendarCourseEvent & { title: string; type: string; dueAt: string })[];
  live: (CalendarCourseEvent & { title: string; scheduledAt: string; status: string })[];
  exams: {
    id: string;
    title: string;
    kind: string;
    openAt: string | null;
    closeAt: string | null;
    courseName: string | null;
    courseCode: string | null;
    facultyName: string | null;
  }[];
  schedule: (CalendarCourseEvent & {
    dayOfWeek: number;
    startTime: string;
    endTime: string;
    room: string | null;
  })[];
}

export const studentApi = {
  dashboard: () => get<StudentDashboard>("/me/dashboard"),
  // The backend derives identity and the institution from the authenticated
  // session. The only caller-provided inputs are the requested time window.
  calendar: ({ from, to }: StudentCalendarRange) => get<StudentCalendar>("/me/calendar", { from, to }),
  resume: () => get<ResumeCard | null>("/me/resume"),
  matrix: () => get<MatrixCourse[]>("/me/matrix"),
  gaps: () => get<KnowledgeGap[]>("/me/gaps"),
  results: () => get<ResultCourse[]>("/me/results"),
  materials: () => get<MaterialRow[]>("/me/materials"),
  profile: () => get<MeProfile>("/me/profile"),
  achievements: () => get<AchievementBadge[]>("/me/achievements"),
  skills: () => get<SkillRow[]>("/me/skills"),
  loans: () => get<Loan[]>("/me/loans"),
  labSessions: () => get<LabSession[]>("/me/lab-sessions"),
  recordLab: (labId: string, experimentName: string) => post<LabSession>("/me/lab-sessions", { labId, experimentName }),
  myResearch: () => get<ResearchPaper[]>("/me/research"),
  submitResearch: (payload: { title: string; abstract?: string; offeringId?: string; fileUrl?: string }) =>
    post<ResearchPaper>("/me/research", payload),
  notifications: (page: number, limit = 30, q?: string) => getPaged<AppNotification>("/notifications", { page, limit, q }),
  messages: (page: number, limit = 30) => getPaged<Message>("/messages", { page, limit }),
  /** Keyset page of the inbox. "" starts the walk (the literal `?cursor=` the server needs; buildUrl drops empty query values). */
  notificationsCursor: (cursor: string, limit = 30) =>
    getPage<AppNotification>(`/notifications?cursor=${encodeURIComponent(cursor)}`, { limit }),
  messagesCursor: (cursor: string, limit = 30) =>
    getPage<Message>(`/messages?cursor=${encodeURIComponent(cursor)}`, { limit }),
  sendMessage: (payload: { toUserId: string; body: string }) => post<Message>("/messages", payload),
  readAllMessages: (fromUserId?: string) =>
    post<{ updated: number }>("/messages/read-all", fromUserId === undefined ? {} : { fromUserId }),
  readAllNotifications: () => post<{ updated: number }>("/notifications/read-all"),
  markNotification: (id: string) => patch<AppNotification>(`/notifications/${id}/read`),
  onboardingComplete: () => post("/me/onboarding/complete"),
  theme: (themePreference: "LIGHT" | "DARK" | "SYSTEM") => put("/me/theme", { themePreference }),
};

export interface ResultCourse {
  offeringId: string;
  term: string;
  courseCode: string;
  courseName: string;
  themeColor?: string | null;
  gradePct: number | null;
  breakdown: { kind: string; score: number | null; maxScore: number | null; weight?: number | null; feedback?: string | null }[];
}

export interface MaterialRow {
  id: string;
  name: string;
  description?: string | null;
  type: string;
  sizeBytes: number | string;
  url: string;
  courseName?: string;
  courseCode?: string;
  offeringId?: string;
  uploadedAt?: string;
}

export interface MeProfile {
  id: string;
  email?: string;
  firstName?: string;
  lastName?: string;
  role?: string;
  student?: { universityId?: string | null; year?: number | null; gpa?: number | null; totalXp?: number | null; level?: number | null; faculty?: { id: string; name: string } | null; department?: { id: string; name: string } | null } | null;
  teacher?: { specialty?: string | null; rank?: string | null; department?: { id: string; name: string } | null; position?: string | null } | null;
  memberships?: unknown;
  [k: string]: unknown;
}

/** GET /me/skills: a UserSkill row (keyed by skillId) with its Skill nested. */
export interface SkillRow { skillId: string; level: number; progressPct?: number | null; skill: { name: string } }
export interface LabSession { id: string; labId?: string; labName?: string; experimentName: string; progressPct?: number | null; score?: number | null; completedAt?: string | null; createdAt?: string }
export type { AuthUser };
