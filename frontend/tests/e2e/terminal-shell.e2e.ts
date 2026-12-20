import { expect, test } from '@playwright/test';
import { FIXED_NOW, meProfile, ROLE_USERS, VALID_LOGIN } from './fixtures/api-fixtures';
import { MY_INSTITUTION_PROFILE } from './fixtures/institutional-fixtures';
import { installMockApi, installStatefulApi, seedSession, statefulOk } from './fixtures/mock-transport';
import { ROLE_HOME } from '../../src/lib/roleHome';

const { id, name, nameEn, slug } = MY_INSTITUTION_PROFILE.institution;
const faculty = { id: 'fac_e2e_engr', name: 'كلية الهندسة وتقنية المعلومات' };
const institution = { id, name, nameEn, slug };

for (const theme of ['light', 'dark'] as const) {
  for (const role of ['ADMIN', 'TEACHER'] as const) {
    test(`${role} ${theme}: work context remains readable and the drawer owns focus`, async ({ page }) => {
      const user = ROLE_USERS[role];
      await page.clock.setFixedTime(new Date(FIXED_NOW));
      await page.setViewportSize({ width: 1280, height: 800 });
      await installMockApi(page.context(), { sessionUser: user, selectedInstitution: true });
      await seedSession(page, null, { theme });
      const memberships = [{ institutionId: id, name, nameEn, slug, role, isActive: true }];
      await installStatefulApi(page, [{ method: 'POST', pattern: '**/auth/login*', fulfill: ({ route }) => {
        const attempt = route.request().postDataJSON();
        expect(attempt.email).toBe(user.email);
        expect(attempt.password).toBe(VALID_LOGIN.password);
        return statefulOk(route, { user: { ...user, currentInstitution: institution, membershipRole: role, memberships }, accessToken: 'terminal-shell-e2e' });
      } }, { method: 'GET', pattern: '**/auth/me*', fulfill: ({ route }) => statefulOk(route, {
        ...meProfile(user),
        currentInstitution: institution,
        membershipRole: role,
        memberships,
        scopeFaculty: role === 'ADMIN' ? faculty : null,
        teacherProfile: role === 'TEACHER' ? {
          position: 'DEPARTMENT_HEAD', positionFacultyId: faculty.id, positionDepartmentId: null, positionFaculty: faculty,
        } : null,
      }) }]);
      await page.goto('/auth');
      await page.locator('#auth-email').fill(user.email);
      await page.locator('#auth-password').fill(VALID_LOGIN.password);
      await page.locator('.auth-submit').click();
      await expect(page).toHaveURL(new RegExp(`${ROLE_HOME[role]}$`));
      const rail = page.getByRole('navigation', { name: 'القائمة الرئيسية' });
      const context = page.locator('.topbar-context');
      await expect(rail).toHaveCSS('background-color', 'rgb(5, 36, 36)');
      await expect(context.locator('[data-context="institution"]')).toHaveText(name);
      if (role === 'ADMIN') {
        await expect(context.locator('[data-context="faculty"]')).toContainText(faculty.name);
      } else {
        await expect(rail.locator('.sidebar-brand-sub')).toContainText('رئيس قسم');
        await expect(context.locator('[data-context="faculty"]')).toHaveCount(0);
      }
      const clipped = await context.locator('.topbar-scope').evaluateAll((chips) => chips.filter((el) =>
        el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 1).length);
      expect(clipped, 'no scope text is clipped at 1280px').toBe(0);
      const search = page.locator('.global-search');
      await expect(search).toBeVisible();
      expect((await search.boundingBox())!.width).toBeLessThan(300);
      const current = page.locator('.topbar-title [aria-current="page"]');
      await expect(current).toBeInViewport();

      for (const width of [768, 390]) {
        await page.setViewportSize({ width, height: 844 });
        const launcher = page.locator('.topbar-mobile-toggle');
        await launcher.press('Enter');
        const close = rail.getByRole('button', { name: 'إغلاق القائمة', exact: true });
        await expect(close).toBeFocused();
        await page.keyboard.press('Shift+Tab');
        await expect(rail.getByRole('button', { name: 'إعادة عرض الجولة', exact: true })).toBeFocused();
        await page.keyboard.press('Tab');
        await expect(close).toBeFocused();
        await page.keyboard.press('Escape');
        await expect(launcher).toHaveAttribute('aria-expanded', 'false');
        await expect(launcher).toBeFocused();
        await page.locator('.topbar-user-trigger').press('Enter');
        const account = page.locator('.topbar-account-context');
        await expect(account).toBeVisible();
        await expect(account).toContainText(name);
        if (role === 'ADMIN') await expect(account).toContainText(faculty.name);
        await page.keyboard.press('Escape');
      }
    });
  }
}

for (const theme of ['light', 'dark'] as const) {
  test(`login ${theme}: rendered accent uses Terminal while warnings stay semantic`, async ({ page }) => {
    await installMockApi(page);
    await seedSession(page, null, { theme });
    await page.goto('/auth');
    await expect(page.locator('.auth-submit')).toHaveCSS('background-color', 'rgb(171, 255, 2)');
    await expect(page.locator('.w2-auth-panel-brand i')).toHaveCSS('color', theme === 'light' ? 'rgb(5, 36, 36)' : 'rgb(171, 255, 2)');
    const palette = await page.evaluate(() => {
      const style = getComputedStyle(document.body);
      return Object.fromEntries(['--w-amber', '--warning-ink', '--terminal-warning-ink'].map((key) =>
        [key, style.getPropertyValue(key).trim().toLowerCase()]));
    });
    expect(palette['--w-amber']).toBe('#abff02');
    expect(palette['--warning-ink']).toBe(palette['--terminal-warning-ink']);
    expect(palette['--warning-ink']).not.toBe('#abff02');
  });
}
