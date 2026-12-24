import { expect, test } from './fixtures/e2e';

for (const width of [390, 1440]) {
  test.describe(`${width}px refreshed search options`, () => {
    test.use({ e2eRole: 'STUDENT', viewport: { width, height: 844 }, themeSeed: 'dark', reducedMotion: 'reduce' });

    test('Enter ignores a cached result hidden during same-term refresh', async ({ page }, info) => {
      const term = 'تجربة استعلام';
      const oldTitle = 'نتيجة تجريبية سابقة';
      const newTitle = 'نتيجة تجريبية حديثة';
      const payload = (title: string, href: string) => ({ data: { courses: [{ id: title, title, subtitle: '', href, iconEmoji: null, themeColor: null }], lectures: [], papers: [], tracks: [] } });
      let attempts = 0;
      let release!: () => void;
      const refresh = new Promise<void>(resolve => { release = resolve; });
      await page.route('**/api/v1/search/global?*', async route => {
        expect(new URL(route.request().url()).searchParams.get('q')).toBe(term);
        attempts += 1;
        if (attempts === 1) return route.fulfill({ json: payload(oldTitle, '/student/schedule') });
        await refresh;
        return route.fulfill({ json: payload(newTitle, '/student/courses') });
      });
      try {
        await page.goto('/student/dashboard');
        await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
        const surface = width === 390 ? page.getByRole('dialog', { name: 'لوحة الأوامر والبحث' }) : page.locator('.global-search');
        const input = surface.getByRole('combobox');
        const openSearch = async () => {
          await page.keyboard.press(width === 390 ? 'Control+k' : '/');
          await expect(input).toBeFocused();
          await page.keyboard.insertText(term);
        };
        await openSearch();
        await expect(surface.getByRole('option', { name: oldTitle })).toBeVisible();
        await page.keyboard.press('Escape');
        if (width === 390) await expect(surface).toHaveCount(0);
        else await expect(input).toHaveValue('');
        // Let the 30s freshness window expire without waiting or changing
        // the active account, institution, or typed search term.
        const time = await page.evaluate(() => Date.now());
        await page.clock.setFixedTime(time + 31_000);
        await openSearch();
        await expect.poll(() => attempts).toBe(2);
        await expect(surface.locator('.search-loading')).toBeVisible();
        await expect(surface.getByRole('option', { name: oldTitle })).toHaveCount(0);
        const advertisedOption = await input.evaluate(el => {
          const id = el.getAttribute('aria-activedescendant');
          return { id, exists: id ? !!document.getElementById(id) : false };
        });
        await page.screenshot({ path: info.outputPath('loading.png'), animations: 'disabled' });
        await page.keyboard.press('Enter');
        const pathname = new URL(page.url()).pathname;
        console.log('SEARCH_HIDDEN_ENTER ' + JSON.stringify({ width, advertisedOption, pathname, attempts }));
        await page.screenshot({ path: info.outputPath('after-enter.png'), animations: 'disabled' });
        expect(pathname, 'Enter must not navigate to a result hidden by the loading state').toBe('/student/dashboard');
        expect(advertisedOption.id).toBeNull();
        await expect(input).toBeFocused();
        release();
        await expect(surface.getByRole('option', { name: newTitle })).toBeVisible();
        await page.screenshot({ path: info.outputPath('settled.png'), animations: 'disabled' });
        await page.keyboard.press('Enter');
        await expect(page).toHaveURL(/\/student\/courses$/);
      } finally {
        release();
      }
    });

    test('quick actions are keyboard-selectable only on the surface that shows them during a fetch', async ({ page }) => {
      let release!: () => void;
      const fetch = new Promise<void>(resolve => { release = resolve; });
      await page.route('**/api/v1/search/global?*', async route => {
        await fetch;
        await route.fulfill({ json: { data: { courses: [], lectures: [], papers: [], tracks: [] } } });
      });
      try {
        await page.goto('/student/dashboard');
        await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
        const surface = width === 390 ? page.getByRole('dialog', { name: 'لوحة الأوامر والبحث' }) : page.locator('.global-search');
        const input = surface.getByRole('combobox');
        const action = surface.getByRole('option', { name: 'الجدول الدراسي', exact: true });
        const pendingRequest = page.waitForRequest('**/api/v1/search/global?*');
        await page.keyboard.press(width === 390 ? 'Control+k' : '/');
        await expect(input).toBeFocused();
        await page.keyboard.insertText('الجدول الدراسي');
        await pendingRequest;
        await expect(surface.locator('.search-loading')).toBeVisible();
        if (width === 390) {
          await expect(action).toBeVisible();
          await expect(input).toHaveAttribute('aria-activedescendant', (await action.getAttribute('id'))!);
        } else {
          await expect(action).toHaveCount(0);
        }
        await page.keyboard.press('Enter');
        if (width === 390) {
          await expect(page).toHaveURL(/\/student\/schedule$/);
        } else {
          await expect(page).toHaveURL(/\/student\/dashboard$/);
          await expect(input).not.toHaveAttribute('aria-activedescendant');
          release();
          await expect(action).toBeVisible();
          await page.keyboard.press('Enter');
          await expect(page).toHaveURL(/\/student\/schedule$/);
        }
      } finally {
        release();
      }
    });

    test('a failed same-institution refresh restores the cached match after loading', async ({ page }) => {
      const term = 'بحث تجريبي محفوظ';
      let attempts = 0;
      await page.route('**/api/v1/search/global?*', async route => {
        attempts += 1;
        if (attempts > 1) return route.fulfill({ status: 429, json: { error: { message: 'Fixture rate limit' } } });
        return route.fulfill({ json: { data: { courses: [], lectures: [], tracks: [], papers: [{
          id: 'fixture-cache-paper', title: term, subtitle: '', href: '/student/schedule', iconEmoji: null, themeColor: null,
        }] } } });
      });
      await page.goto('/student/dashboard');
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
      const surface = width === 390 ? page.getByRole('dialog', { name: 'لوحة الأوامر والبحث' }) : page.locator('.global-search');
      const input = surface.getByRole('combobox');
      const result = surface.getByRole('option', { name: term, exact: true });
      const search = async () => {
        await page.keyboard.press(width === 390 ? 'Control+k' : '/');
        await expect(input).toBeFocused();
        await page.keyboard.insertText(term);
      };
      await search();
      await expect(result).toBeVisible();
      await page.keyboard.press('Escape');
      if (width === 390) await expect(surface).toHaveCount(0);
      else await expect(input).toHaveValue('');
      await page.clock.setFixedTime(await page.evaluate(() => Date.now()) + 31_000);
      const failed = page.waitForResponse(response => response.url().includes('/search/global?') && response.status() === 429);
      await search();
      await failed;
      await expect(result).toBeVisible();
      await expect(surface.getByRole('button', { name: 'إعادة المحاولة' })).toHaveCount(0);
      await page.keyboard.press('Enter');
      await expect(page).toHaveURL(/\/student\/schedule$/);
    });
  });
}
