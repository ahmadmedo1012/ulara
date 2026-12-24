import { test, expect } from './fixtures/e2e';
import { QUALITY_USER, meProfile } from './fixtures/api-fixtures';
import { MY_INSTITUTION_PROFILE } from './fixtures/institutional-fixtures';
import { authStorageJson, installMockApi, installStatefulApi, statefulOk } from './fixtures/mock-transport';

for (const width of [390, 1440]) {
  test.describe(`${width}px`, () => {
    test.use({ e2eRole: 'QUALITY', themeSeed: 'dark', viewport: { width, height: 844 }, reducedMotion: 'reduce' });

    test('names the selected institution rather than implying the assigned faculty filters the dashboard', async ({ page, context }, testInfo) => {
      const user = { ...QUALITY_USER, scopeFacultyId: 'audit-faculty-fixture' };
      const { id, name, nameEn, slug } = MY_INSTITUTION_PROFILE.institution;
      await context.addInitScript((json) => localStorage.setItem('ula-auth', json), authStorageJson(user, 'fixture', true));
      // Match both cold-session refresh and /auth/me to the same selected
      // institution; the local seed alone does not establish this context.
      await installMockApi(page, { sessionUser: user, selectedInstitution: true });
      await installStatefulApi(page, [{ method: 'GET', pattern: '**/auth/me*', fulfill: ({ route }) => statefulOk(route, {
        ...meProfile(user), currentInstitution: { id, name, nameEn, slug }, membershipRole: 'QUALITY',
        memberships: [{ institutionId: id, name, nameEn, slug, role: 'QUALITY', isActive: true }],
      }) }]);
      await page.goto('/quality/dashboard');
      // Ensure the page has resolved rather than reading a loading shell.
      await expect(page.getByRole('link', { name: /معدل الحضور/ }).locator('.sg-kpi-value')).toHaveText('80٪');
      const meta = page.locator('.pf-page-meta');
      await expect(meta).not.toContainText('نطاق الكلّيّة المعيّن', { timeout: 4000 });
      await expect(meta).toContainText('على مستوى المؤسسة');
      await expect(meta).toContainText(name);
      await expect(page.getByText('قراءة فقط', { exact: true })).toBeVisible();
      await page.screenshot({ path: testInfo.outputPath(`quality-dashboard-institution-scope-${width}.png`) });
    });
  });
}
