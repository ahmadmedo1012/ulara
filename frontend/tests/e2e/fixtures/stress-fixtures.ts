/**
 * stress-fixtures.ts — r386 §3.1 stress fixture set.
 *
 * The clean e2e fixtures exercise happy-path data only. Real overlaps appear
 * with LONG Arabic names, 12-digit numbers, many badges on one row, long
 * emails/URLs, missing images, 0/1/200-row lists, mixed Arabic+Latin+digits
 * strings, very long single words, and every status variant — none of which a
 * clean fixture exercises. This module reuses `installMockApi` / `ROLE_USERS`
 * and overrides the data-heavy endpoints with pathological values so the whole
 * matrix can be run with BOTH fixture sets. Overlaps that only appear with
 * stress data are real defects.
 *
 * Implementation: `stressRoutes()` returns `standardRoutes()` unchanged except
 * for a few data-heavy endpoints whose responses are rebuilt by MAPPING the real
 * fixture rows (shape preserved exactly) and swapping display fields for
 * pathological values — so nothing can crash on a missing field.
 *
 * Usage:
 *   import { installMockApi, seedSession } from './mock-transport';
 *   import { stressRoutes } from './stress-fixtures';
 *   await seedSession(ctx, ROLE_USERS.STUDENT);
 *   await installMockApi(ctx, { routes: stressRoutes(), sessionUser: ROLE_USERS.STUDENT });
 */
import { ok, standardRoutes } from './mock-transport';
import type { MockRouteDef } from './mock-transport';
import { COLLEGES_LEADERBOARD, NOTIFICATIONS, ADMIN_USERS_PAGE } from './api-fixtures';

/** Pathological strings — ~3× a normal value, mixed direction, digits. */
export const STRESS = {
  longName: 'كلية الهندسة والتكنولوجيا والعمارة الحضرية والتصميم الصناعي المتقدم والمستدام',
  veryLongWord: 'والمستجداتتكنولوجياالذكاءالاصطناعيالمتعددةالتخصصات',
  mixed: 'طالب ABC-2026 رقم 123456789012 في MIS-411 قسم الذكاء الاصطناعي',
  longEmail: 'very.long.student.name.for.stress.testing@university-of-engineering-and-technology.edu.ly',
  longUrl: 'https://platform.example.edu.ly/courses/2026/spring/advanced-computer-engineering-capstone-project',
  bigXp: 987654321012,
  bigCount: 123456789012,
  bigGpa: 4.3210,
  badges: ['متفوق', 'حضور ممتاز', 'مشروع 1', 'مشروع 2', 'اختبار أ', 'اختبار ب', 'مشاركة', 'تسليم مبكر'],
  statuses: ['مكتمل', 'قيد التنفيذ', 'متأخر', 'ملغي', 'معلّق', 'مسودة', 'منشور', 'مؤرشف'],
} as const;

/** Cycle through the pathological display strings. */
const disp = (i: number): string => [STRESS.longName, STRESS.mixed, STRESS.veryLongWord][i % 3]!;

/** Leaderboard: real shape, pathological names + 12-digit quantities. */
function stressLeaderboard() {
  return {
    colleges: COLLEGES_LEADERBOARD.colleges.map((c, i) => ({
      ...c,
      name: disp(i),
      city: disp(i + 1),
      studentCount: STRESS.bigCount - i,
      teacherCount: 9876543210 + i,
      totalXp: STRESS.bigXp - i * 1000,
      avgXp: 123456 + i,
      avgGpa: STRESS.bigGpa,
      publishedPapers: 1234567890 + i,
      examAttempts: 98765432101 + i,
      labSessions: 23456789012 + i,
      completedEnrollments: 34567890123 + i,
    })),
  };
}

/** Notifications: real shape, 1 long row + a 200-row wall variant. */
function stressNotifications(n: number) {
  const base = NOTIFICATIONS[0];
  return {
    data: Array.from({ length: n }, (_, i) => ({
      ...base,
      id: `ntf_stress_${i}`,
      title: disp(i),
      body: `${STRESS.mixed} — ${STRESS.longUrl}`,
    })),
    meta: { page: 1, total: n, totalPages: 1, unread: n },
  };
}

/** Admin users: real shape, long names + long emails + missing avatars. */
function stressUsers(n: number) {
  const base = ADMIN_USERS_PAGE.data[0]!;
  return {
    data: Array.from({ length: n }, (_, i) => ({
      ...base,
      id: `usr_stress_${i}`,
      firstName: disp(i),
      lastName: STRESS.veryLongWord,
      email: i % 2 ? STRESS.longEmail : `s${i}@zu.edu.ly`,
      avatarColor: i % 4 === 0 ? null : base.avatarColor, // missing avatars
      isActive: i % 3 !== 0,
    })),
    meta: { page: 1, limit: 20, total: n, totalPages: 1 },
  };
}

/**
 * standardRoutes() with the data-heavy endpoints overridden by stress data.
 * Everything else (auth, permissions, small lookups) is reused unchanged.
 *
 * Shape contract (r387 V-lane audit): each override must match the CLEAN
 * route's envelope byte-for-byte — /colleges/leaderboard and /enrollments/me
 * serve ok(...) (data-wrapped), while /notifications and /admin/users serve
 * the RAW paginated body ({data, meta} — their hooks read axios res.data
 * verbatim, so an ok() wrap double-nests and the feed errors into
 * skeletons). The empty-courses override targets /enrollments/me — the
 * endpoint useMyEnrollments actually reads; no /student/courses mock route
 * exists, so an override keyed on it silently no-ops.
 */
export function stressRoutes(): MockRouteDef[] {
  const override: Record<string, () => unknown> = {
    '/colleges/leaderboard': () => ok(stressLeaderboard()),
    '/notifications': () => stressNotifications(200), // 200-row density wall, raw {data, meta}
    '/admin/users': () => stressUsers(200), // raw {data, meta} like ADMIN_USERS_PAGE
    '/enrollments/me': () => ok([]), // empty state — useMyEnrollments' real endpoint
  };
  return standardRoutes().map((r) => {
    const mk = Object.entries(override).find(([k]) => r.path === k || r.path.endsWith(k))?.[1];
    return mk ? { ...r, json: mk() } : r;
  });
}