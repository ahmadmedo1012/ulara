/**
 * r404 — the authenticated-app screen atlas (Agent 2 · ember-app).
 *
 * The ~60 most important logged-in surfaces × {1440, 390} × light
 * (top-20 also dark), built on the r397 mock harness (seedSession +
 * installMockApi — no backend, no database).
 *
 * Every entry: { id, role, route, dark? } — `id` is the file stem.
 * Detail routes use the api-fixtures ids so the mock transport
 * answers with the rich payloads.
 */
export const DETAIL_IDS = {
  offering: 'offr_e2e_algorithms',
  lecture: 'lec_e2e_greedy',
};

export const SCREENS = [
  // ── STUDENT (the hero family) ──────────────────────────────────
  { id: 'student-dashboard', role: 'STUDENT', route: '/student/dashboard', dark: true },
  { id: 'student-schedule', role: 'STUDENT', route: '/student/schedule' },
  { id: 'student-calendar', role: 'STUDENT', route: '/student/calendar' },
  { id: 'student-courses', role: 'STUDENT', route: '/student/courses', dark: true },
  { id: 'student-course-detail', role: 'STUDENT', route: `/student/courses/${DETAIL_IDS.offering}` },
  { id: 'student-catalog', role: 'STUDENT', route: '/student/catalog' },
  { id: 'student-results', role: 'STUDENT', route: '/student/results' },
  { id: 'student-matrix', role: 'STUDENT', route: '/student/matrix', dark: true },
  { id: 'student-exams', role: 'STUDENT', route: '/student/online-exams', dark: true },
  { id: 'student-player', role: 'STUDENT', route: `/student/lectures/${DETAIL_IDS.lecture}`, dark: true },
  { id: 'student-library', role: 'STUDENT', route: '/student/library', dark: true },
  { id: 'student-research', role: 'STUDENT', route: '/student/research', dark: true },
  { id: 'student-ai', role: 'STUDENT', route: '/student/ai' },
  { id: 'student-labs', role: 'STUDENT', route: '/student/labs' },
  { id: 'student-live', role: 'STUDENT', route: '/student/live' },
  { id: 'student-training', role: 'STUDENT', route: '/training', dark: true },
  { id: 'student-gamification', role: 'STUDENT', route: '/student/gamification', dark: true },
  { id: 'student-skills', role: 'STUDENT', route: '/student/skills' },
  { id: 'student-community', role: 'STUDENT', route: '/community' },
  { id: 'student-social', role: 'STUDENT', route: '/student/social' },
  { id: 'student-profile', role: 'STUDENT', route: '/student/profile', dark: true },
  { id: 'student-messages', role: 'STUDENT', route: '/student/messages', dark: true },
  { id: 'student-alerts', role: 'STUDENT', route: '/student/alerts' },
  { id: 'student-payment', role: 'STUDENT', route: '/student/payment' },
  { id: 'student-downloads', role: 'STUDENT', route: '/student/downloads' },
  { id: 'shared-settings', role: 'STUDENT', route: '/settings', dark: true },

  // ── TEACHER ────────────────────────────────────────────────────
  { id: 'teacher-dashboard', role: 'TEACHER', route: '/teacher/dashboard', dark: true },
  { id: 'teacher-intelligence', role: 'TEACHER', route: '/teacher/intelligence' },
  { id: 'teacher-schedule', role: 'TEACHER', route: '/teacher/schedule' },
  { id: 'teacher-attendance', role: 'TEACHER', route: '/teacher/attendance' },
  { id: 'teacher-students', role: 'TEACHER', route: '/teacher/students' },
  { id: 'teacher-materials', role: 'TEACHER', route: '/teacher/materials' },
  { id: 'teacher-grades', role: 'TEACHER', route: '/teacher/grades', dark: true },
  { id: 'teacher-assignments', role: 'TEACHER', route: '/teacher/assignments' },
  { id: 'teacher-exams', role: 'TEACHER', route: '/teacher/exams', dark: true },
  { id: 'teacher-research', role: 'TEACHER', route: '/teacher/research' },
  { id: 'teacher-live', role: 'TEACHER', route: '/teacher/live' },
  { id: 'teacher-profile', role: 'TEACHER', route: '/teacher/profile' },
  { id: 'teacher-messages', role: 'TEACHER', route: '/teacher/messages' },

  // ── ADMIN ───────────────────────────────────────────────────────
  { id: 'admin-dashboard', role: 'ADMIN', route: '/admin/dashboard', dark: true },
  { id: 'institution-overview', role: 'ADMIN', route: '/institution', dark: true },
  { id: 'institution-people', role: 'ADMIN', route: '/institution/people' },
  { id: 'admin-teachers', role: 'ADMIN', route: '/admin/teachers' },
  { id: 'admin-faculties', role: 'ADMIN', route: '/admin/faculties' },
  { id: 'admin-courses', role: 'ADMIN', route: '/admin/courses' },
  { id: 'admin-students', role: 'ADMIN', route: '/admin/students' },
  { id: 'admin-digital', role: 'ADMIN', route: '/admin/digital' },
  { id: 'admin-reports', role: 'ADMIN', route: '/admin/reports' },
  { id: 'admin-settings', role: 'ADMIN', route: '/admin/settings' },

  // ── QUALITY ─────────────────────────────────────────────────────
  { id: 'quality-dashboard', role: 'QUALITY', route: '/quality/dashboard', dark: true },
  { id: 'institution-quality', role: 'QUALITY', route: '/institution/quality' },
  { id: 'quality-courses', role: 'QUALITY', route: '/quality/courses' },
  { id: 'quality-professors', role: 'QUALITY', route: '/quality/professors' },
  { id: 'quality-moderation', role: 'QUALITY', route: '/quality/exam-moderation' },
  { id: 'quality-reports', role: 'QUALITY', route: '/quality/reports' },

  // ── OWNER ────────────────────────────────────────────────────────
  { id: 'owner-dashboard', role: 'OWNER', route: '/owner/dashboard', dark: true },
  { id: 'owner-realtime', role: 'OWNER', route: '/owner/realtime', dark: true },
  { id: 'owner-users', role: 'OWNER', route: '/owner/users' },
  { id: 'owner-institutions', role: 'OWNER', route: '/owner/institutions' },
  { id: 'owner-education', role: 'OWNER', route: '/owner/education' },
  { id: 'owner-system', role: 'OWNER', route: '/owner/system' },
];

export const VIEWPORTS = [
  { name: '1440', width: 1440, height: 900 },
  { name: '390', width: 390, height: 844 },
];
