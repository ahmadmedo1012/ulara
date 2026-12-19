import type { BrowserContext, Page } from '@playwright/test';
import { test, expect } from './fixtures/e2e';
import { authStorageJson, installStatefulApi, statefulOk } from './fixtures/mock-transport';
import { ADMIN_USER, meProfile } from './fixtures/api-fixtures';
import { MY_INSTITUTION_PROFILE } from './fixtures/institutional-fixtures';

async function seedSelectedInstitution(page: Page, context: BrowserContext) {
  await context.addInitScript((json) => {
    localStorage.setItem('ula-auth', json);
  }, authStorageJson(ADMIN_USER, 'e2e-token-student', true));
  const { id, name, nameEn, slug } = MY_INSTITUTION_PROFILE.institution;
  await installStatefulApi(page, [{
    method: 'GET',
    pattern: '**/auth/me*',
    fulfill: async ({ route }) => {
      await statefulOk(route, {
        ...meProfile(ADMIN_USER),
        currentInstitution: { id, name, nameEn, slug },
        membershipRole: 'ADMIN',
        memberships: [{ institutionId: id, name, nameEn, slug, role: 'ADMIN', isActive: true }],
      });
    },
  }]);
}

const THEMES = ['light', 'dark'] as const;

for (const theme of THEMES) {
  for (const width of [360, 390, 430]) {
    test.describe(`institution students tabs / ${theme} ${width}px`, () => {
      test.use({
        e2eRole: 'ADMIN', themeSeed: theme, colorScheme: theme,
        viewport: { width, height: 844 }, reducedMotion: 'reduce',
      });

      test('Arabic tabs rove one focus stop and reveal their named panels', async ({ page, context }) => {
        await seedSelectedInstitution(page, context);
        await page.goto('/institution/students');
        const tabs = page.getByRole('tablist', { name: 'أقسام الطلاب والمتعلمين' });
        await expect(tabs).toHaveCSS('direction', 'rtl');
        const register = tabs.getByRole('tab', { name: 'السجل العام للمتعلمين' });
        const enrollment = tabs.getByRole('tab', { name: 'التسجيل بالبرامج' });
        const credentials = tabs.getByRole('tab', { name: 'الشهادات الممنوحة' });
        const expectActive = async (name: string) => {
          const active = tabs.getByRole('tab', { name, selected: true });
          const panel = page.getByRole('tabpanel', { name });
          await expect(tabs.locator('[tabindex="0"]')).toHaveCount(1);
          await expect(active).toHaveAttribute('tabindex', '0');
          await expect(page.getByRole('tabpanel')).toHaveCount(1);
          await expect(panel).toHaveAttribute('id', (await active.getAttribute('aria-controls'))!);
          await expect(panel).toHaveAttribute('aria-labelledby', (await active.getAttribute('id'))!);
        };

        await expectActive('التسجيل بالبرامج');
        await enrollment.focus();
        await page.keyboard.press('ArrowLeft');
        await expect(credentials).toBeFocused();
        await expectActive('الشهادات الممنوحة');
        await expect(credentials).toHaveCSS('outline-style', 'solid');
        await expect(credentials).toBeInViewport({ ratio: 0.98 });
        if (process.env.C2_STAFF_SHOTS && width === 360) {
          await page.screenshot({ path: `${process.env.C2_STAFF_SHOTS}/c2-institution-tabs-${theme}.png` });
        }
        await page.keyboard.press('ArrowLeft');
        await expect(register).toBeFocused();
        await expectActive('السجل العام للمتعلمين');
        await page.keyboard.press('ArrowRight');
        await expect(credentials).toBeFocused();
        await page.keyboard.press('Home');
        await expect(register).toBeFocused();
        await page.keyboard.press('End');
        await expect(credentials).toBeFocused();
        await page.keyboard.press('Tab');
        await expect(page.getByRole('tabpanel', { name: 'الشهادات الممنوحة' })).toBeFocused();
        await page.keyboard.press('Shift+Tab');
        await expect(credentials).toBeFocused();
      });

      test('organization view tabs support Home and End', async ({ page, context }) => {
        await seedSelectedInstitution(page, context);
        await page.goto('/institution/organization');
        const tabs = page.getByRole('tablist', { name: 'طريقة العرض' });
        const tree = tabs.getByRole('tab', { name: 'شجرة' });
        const list = tabs.getByRole('tab', { name: 'قائمة' });
        await tree.focus();
        await page.keyboard.press('End');
        await expect(list).toBeFocused();
        await expect(list).toHaveAttribute('aria-selected', 'true');
        await expect(page.getByRole('tabpanel', { name: 'قائمة' })).toBeVisible();
        await page.keyboard.press('Home');
        await expect(tree).toBeFocused();
        await expect(tree).toHaveAttribute('aria-selected', 'true');
        await expect(page.getByRole('tabpanel', { name: 'شجرة' })).toBeVisible();
      });
    });
  }
}
