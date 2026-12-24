import { expect, test } from './fixtures/e2e';

test.use({ e2eRole: 'STUDENT', themeSeed: 'dark', reducedMotion: 'reduce' });

for (const width of [920, 1024, 1200, 1201]) {
  test(`slash opens the visible search surface at ${width}px`, async ({ page }, info) => {
    await page.setViewportSize({ width, height: 720 });
    await page.goto('/student/dashboard');
    const pill = page.locator('.global-search input');
    const palette = page.getByRole('dialog', { name: 'لوحة الأوامر والبحث' });
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await page.keyboard.press('Tab');
    await expect(page.locator('.skip-link')).toBeFocused();
    if (width <= 1200) await expect(pill).toBeHidden();
    else await expect(pill).toBeVisible();

    await page.keyboard.press('/');
    const focus = await page.evaluate(() => ({ width: innerWidth, seat: document.activeElement?.className, label: document.activeElement?.getAttribute('aria-label') }));
    console.log('SLASH_FOCUS ' + JSON.stringify(focus));
    await page.screenshot({ path: info.outputPath('after-slash.png'), animations: 'disabled' });
    if (width <= 1200) await expect(palette.getByRole('combobox')).toBeFocused({ timeout: 1500 });
    else await expect(pill).toBeFocused({ timeout: 1500 });
  });
}

for (const surface of ['palette', 'pill'] as const) {
  test(`${surface} Enter ignores the superseded term and accepts the settled replacement`, async ({ page }, info) => {
    const viewport = surface === 'palette' ? { width: 740, height: 320 } : { width: 1440, height: 844 };
    await page.setViewportSize(viewport);
    await page.goto('/student/dashboard');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await page.keyboard.press(surface === 'palette' ? 'Control+k' : '/');
    const search = surface === 'palette' ? page.getByRole('dialog', { name: 'لوحة الأوامر والبحث' }) : page.locator('.global-search');
    const input = search.getByRole('combobox');
    await expect(input).toBeFocused();
    await page.keyboard.insertText('الجدول الدراسي');
    await expect(search.getByRole('option', { selected: true })).toContainText('الجدول الدراسي');

    // Observe the same native event that would dispatch the selected option.
    await page.evaluate(() => {
      document.addEventListener('keydown', event => {
        if (event.key !== 'Enter' || !(event.target instanceof HTMLInputElement)) return;
        const id = event.target.getAttribute('aria-activedescendant');
        sessionStorage.setItem('search-first-enter', JSON.stringify({
          value: event.target.value,
          option: id ? document.getElementById(id)?.textContent?.trim() ?? null : null,
        }));
      }, { capture: true, once: false });
    });
    await page.keyboard.press('Control+a');
    await page.keyboard.insertText('مقرّراتي الدراسية');
    await page.keyboard.press('Enter');
    const firstEnter = await page.evaluate(() => JSON.parse(sessionStorage.getItem('search-first-enter') ?? '{}'));
    console.log('SEARCH_REPLACED ' + JSON.stringify({ surface, firstEnter, path: new URL(page.url()).pathname }));
    await page.screenshot({ path: info.outputPath('after-immediate-enter.png'), animations: 'disabled' });
    expect(firstEnter).toEqual({ value: 'مقرّراتي الدراسية', option: null });
    await expect(page).toHaveURL(/\/student\/dashboard$/);
    await expect(input).toBeFocused();
    await expect(search.getByRole('option', { selected: true })).toContainText('مقرّراتي الدراسية');
    await page.screenshot({ path: info.outputPath('settled-option.png'), animations: 'disabled' });
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/\/student\/courses$/);
  });
}
