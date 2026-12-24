import { expect, test } from './fixtures/e2e';
import { ADMIN_USER } from './fixtures/api-fixtures';
import { MY_INSTITUTION_PROFILE } from './fixtures/institutional-fixtures';
import { authStorageJson, installMockApi } from './fixtures/mock-transport';

const { id, name, nameEn, slug } = MY_INSTITUTION_PROFILE.institution;
const institutionA = { id, name, nameEn, slug };
const institutionB = { id: 'search_fixture_b', name: 'جامعة الاختبار الثانية', nameEn: 'Second fixture institution', slug: 'search-fixture-b' };
const memberships = [institutionA, institutionB].map(institution => ({
  institutionId: institution.id, name: institution.name, nameEn: institution.nameEn,
  slug: institution.slug, role: 'ADMIN', isActive: true,
}));
const sessions = (institution: typeof institutionA) => ({
  user: { ...ADMIN_USER, onboardingCompletedAt: new Date(0).toISOString(), memberships, currentInstitution: institution, membershipRole: 'ADMIN' },
  accessToken: institution === institutionA ? 'search-fixture-token-a' : 'search-fixture-token-b',
});
const term = 'دراسة تجريبية';
const paperA = 'دراسة تجريبية في المؤسسة الأولى';
const paperB = 'دراسة تجريبية في المؤسسة الثانية';
const results = (title: string, id: string) => ({ data: {
  courses: [], lectures: [], tracks: [], papers: [{
    id, title, subtitle: 'عنوان اختباري', iconEmoji: null, themeColor: null, href: `/document/${id}.pdf?paper=${id}`,
  }],
} });

for (const viewport of [{ width: 390, height: 844 }, { width: 1440, height: 844 }]) {
  test.describe(`${viewport.width}px institution-scoped search`, () => {
    test.use({ e2eRole: 'ADMIN', viewport, themeSeed: 'dark', reducedMotion: 'reduce' });
    test('a failed lookup after switching institutions never reuses the prior paper result', async ({ page, context }, info) => {
      await context.addInitScript(auth => localStorage.setItem('ula-auth', auth), authStorageJson(ADMIN_USER, 'search-fixture', true));
      await installMockApi(page, { sessionUser: ADMIN_USER, selectedInstitution: true });
      let institution = institutionA;
      await page.route('**/api/v1/auth/refresh', route => route.fulfill({ json: { data: sessions(institution) } }));
      await page.route('**/api/v1/auth/me', route => route.fulfill({ json: { data: sessions(institution).user } }));
      await page.route('**/api/v1/auth/select-institution', async route => {
        expect(route.request().postDataJSON()).toEqual({ institutionId: institutionB.id });
        institution = institutionB;
        await route.fulfill({ json: { data: sessions(institution) } });
      });
      let requestsB = 0;
      await page.route('**/api/v1/search/global?*', async route => {
        expect(new URL(route.request().url()).searchParams.get('q')).toBe(term);
        const auth = (await route.request().allHeaders()).authorization;
        if (auth === `Bearer ${sessions(institutionB).accessToken}`) {
          requestsB += 1;
          if (requestsB === 1) return route.fulfill({ status: 429, json: { error: { message: 'Fixture rate limit' } } });
          return route.fulfill({ json: results(paperB, 'scope-b') });
        }
        expect(auth).toBe(`Bearer ${sessions(institutionA).accessToken}`);
        return route.fulfill({ json: results(paperA, 'scope-a') });
      });

      await page.goto('/admin/dashboard');
      const switcher = page.getByRole('button', { name: 'المؤسسة الحالية', exact: true });
      await expect(switcher).toHaveAttribute('aria-description', institutionA.name);
      await expect(switcher).toBeVisible();
      const palette = page.getByRole('dialog', { name: 'لوحة الأوامر والبحث' });
      const search = viewport.width === 390 ? palette : page.locator('.global-search');
      const input = search.getByRole('combobox');
      const openSearch = async () => {
        await page.keyboard.press(viewport.width === 390 ? 'Control+k' : '/');
        await expect(input).toBeFocused();
        await page.keyboard.insertText(term);
      };
      await openSearch();
      await expect(search.getByRole('option', { name: new RegExp(paperA) })).toBeVisible();
      await page.keyboard.press('Escape');
      if (viewport.width === 390) await expect(palette).toHaveCount(0);
      await switcher.click();
      await page.getByRole('menu', { name: 'تبديل المؤسسة' }).getByRole('menuitem', { name: new RegExp(institutionB.name) }).click();
      await expect(switcher).toHaveAttribute('aria-description', institutionB.name);
      const failedB = page.waitForResponse(response => new URL(response.url()).pathname.endsWith('/search/global') && response.status() === 429);
      await openSearch();
      await failedB;
      // Poll until React Query's failure has resolved to either the stale
      // row or the explicit retry action; the loading shimmer is neither.
      const old = search.getByRole('option', { name: new RegExp(paperA) });
      const retry = search.getByRole('button', { name: 'إعادة المحاولة' });
      await expect(old.or(retry)).toBeVisible();
      const state = { viewport, institution: await switcher.getAttribute('aria-description'), oldPaperVisible: await old.isVisible(), retryVisible: await retry.isVisible(), requestsB };
      console.log('SEARCH_SCOPE ' + JSON.stringify(state));
      await page.screenshot({ path: info.outputPath('after-scope-error.png'), animations: 'disabled' });
      expect(state.oldPaperVisible, 'a failed lookup must not display the previous institution’s paper').toBe(false);
      await expect(retry).toBeVisible();
      await retry.click();
      await expect(search.getByRole('option', { name: new RegExp(paperB) })).toBeVisible();
      await expect(old).toHaveCount(0);
      await page.screenshot({ path: info.outputPath('after-retry.png'), animations: 'disabled' });
    });
  });
}
