import { ROUTES } from '../../src/lib/routes';
import type { ProgramCourseRow, ProgramVersion } from '../../src/lib/institutional/types';
import { test, expect } from './fixtures/e2e';
import { ADMIN_USER } from './fixtures/api-fixtures';
import { INSTITUTION_PROGRAMS_PAGE } from './fixtures/institutional-fixtures';
import { authStorageJson, installMockApi } from './fixtures/mock-transport';

const program = INSTITUTION_PROGRAMS_PAGE.data[0]!;
const active: ProgramVersion = { id: 'ver_active', programId: program.id, label: 'خطة 2026', status: 'ACTIVE', _count: { courses: 1 } };
const draft: ProgramVersion = { id: 'ver_draft', programId: program.id, label: 'خطة 2027', status: 'DRAFT', _count: { courses: 1 } };
const course = (version: ProgramVersion, code: string, name: string): ProgramCourseRow => ({
  id: `link_${code}`, programVersionId: version.id, courseId: `course_${code}`,
  course: { id: `course_${code}`, code, name }, kind: 'CORE', termNo: 1, creditHours: 3,
});
const activeCourse = course(active, 'SWE101', 'مدخل إلى هندسة البرمجيات');
const draftCourse = course(draft, 'SWE201', 'تصميم النظم');
const pathFor = (v: ProgramVersion) => `/academic/program-versions/${v.id}/courses`;

test.use({ e2eRole: 'ADMIN', themeSeed: 'light', reducedMotion: 'reduce', viewport: { width: 390, height: 844 } });

test('program catalog opens the active curriculum courses before any row selection', async ({ page, context }) => {
  await context.addInitScript((auth) => localStorage.setItem('ula-auth', auth), authStorageJson(ADMIN_USER, 'program-fixture', true));
  await installMockApi(page, {
    sessionUser: ADMIN_USER, selectedInstitution: true,
    overrides: [
      { method: 'GET', path: `/academic/programs/${program.id}`, json: { data: { ...program, versions: [draft, active] } } },
      { method: 'GET', path: pathFor(active), json: { data: [activeCourse] } },
      { method: 'GET', path: pathFor(draft), json: { data: [draftCourse] } },
    ],
  });
  const queries: string[] = [];
  page.on('request', (req) => {
    const p = new URL(req.url()).pathname;
    if (req.method() === 'GET' && /\/academic\/program-versions\/[^/]+\/courses$/.test(p)) {
      queries.push(p);
    }
  });
  await page.goto(ROUTES.institutionPrograms);
  await page.getByRole('table', { name: 'قائمة البرامج' }).getByRole('button').filter({ hasText: program.nameAr }).click();
  await expect(page).toHaveURL(new RegExp(`/institution/programs/${program.id}$`));
  const activeHeading = page.getByRole('heading', { name: `مقررات الخطة: ${active.label}` });
  await expect(activeHeading).toBeVisible();
  const courses = page.getByRole('table', { name: 'مقررات الخطة الدراسية' });
  const empty = page.getByText('لا مقررات في هذه الخطة', { exact: true });
  await expect(courses.getByText('SWE101', { exact: true })).toBeVisible();
  await expect(empty).toHaveCount(0);
  expect(queries[0]).toBe(`/api/v1${pathFor(active)}`);
  await expect(courses.getByText('SWE201', { exact: true })).toHaveCount(0);
  await page.getByRole('table', { name: 'إصدارات الخطة الدراسية' }).getByRole('button').filter({ hasText: draft.label }).click();
  await expect(page.getByRole('heading', { name: `مقررات الخطة: ${draft.label}` })).toBeVisible();
  await expect(courses.getByText('SWE201', { exact: true })).toBeVisible();
  await expect(courses.getByText('SWE101', { exact: true })).toHaveCount(0);
  expect(queries).toContain(`/api/v1${pathFor(draft)}`);
});
