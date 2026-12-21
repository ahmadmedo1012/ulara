import { ROUTES } from '../../src/lib/routes';
import { ADMIN_FACULTIES, ADMIN_USER, meProfile } from './fixtures/api-fixtures';
import { MY_INSTITUTION_PROFILE } from './fixtures/institutional-fixtures';
import { authStorageJson, installMockApi, installStatefulApi, statefulOk } from './fixtures/mock-transport';
import { test, expect } from './fixtures/e2e';

test.use({ e2eRole: 'ADMIN', viewport: { width: 430, height: 932 }, reducedMotion: 'reduce' });

test('a faculty-scoped admin uses the same route with clear scope and academic links', async ({ page, context }) => {
  const faculty = ADMIN_FACULTIES[0]!;
  const user = { ...ADMIN_USER, scopeFacultyId: faculty.id };
  await context.addInitScript((json) => localStorage.setItem('ula-auth', json), authStorageJson(user, 'fixture'));
  // The cold guard must receive the same faculty-scoped persona from the
  // server; localStorage is only the display hint for this fixture.
  await installMockApi(page, { sessionUser: user });
  await installStatefulApi(page, [{
    method: 'GET', pattern: '**/admin/faculties*',
    fulfill: async ({ route }) => statefulOk(route, [faculty]),
  }]);
  await page.goto(ROUTES.adminDashboard);
  await expect(page.locator('.pf-page-meta')).toContainText(faculty.name);
  const nav = page.getByRole('navigation', { name: 'التشغيل الأكاديمي' });
  await expect(nav.getByRole('link', { name: 'الكلّيّات والأقسام' })).toHaveAttribute('href', ROUTES.adminFaculties);
  await expect(nav.getByRole('link', { name: 'المقرّرات والشُّعب' })).toHaveAttribute('href', ROUTES.adminCourses);
});

test('institution legal and license registers are separate and non-owners do not gain editing', async ({ page, context }) => {
  await context.addInitScript((json) => localStorage.setItem('ula-auth', json), authStorageJson(ADMIN_USER, 'fixture', true));
  const { id, name, nameEn, slug } = MY_INSTITUTION_PROFILE.institution;
  await installStatefulApi(page, [{
    method: 'GET', pattern: '**/auth/me*',
    fulfill: async ({ route }) => statefulOk(route, {
      ...meProfile(ADMIN_USER), currentInstitution: { id, name, nameEn, slug }, membershipRole: 'ADMIN',
      memberships: [{ institutionId: id, name, nameEn, slug, role: 'ADMIN', isActive: true }],
    }),
  }]);
  await page.goto(ROUTES.institutionRoot);
  await expect(page.locator('.pf-page-desc')).toHaveText('التصنيف القانوني والتراخيص والسجلات المؤسسية.');
  const registers = page.locator('.inst-overview-records');
  await expect(registers.getByRole('heading', { name: 'الهوية القانونية' })).toBeVisible();
  const identity = registers.locator('.inst-detail-row').filter({ has: page.getByText('اسم المؤسسة', { exact: true }) });
  await expect(identity.locator('dd')).toHaveText(name);
  await expect(page.locator('.inst-overview').getByText(name, { exact: true })).toHaveCount(1);
  await expect(registers.getByRole('heading', { name: 'التراخيص وأذون المزاولة' })).toBeVisible();
  await expect(registers.getByRole('link', { name: 'عرض الكل' })).toHaveAttribute('href', ROUTES.institutionLicenses);
  await expect(registers.getByRole('button', { name: 'تعديل التصنيف' })).toHaveCount(0);
});
