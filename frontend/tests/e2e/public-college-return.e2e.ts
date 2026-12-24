import { expect, test } from './fixtures/e2e';

test.use({ reducedMotion: 'reduce', viewport: { width: 390, height: 844 } });
const detail = '/colleges/clg_e2e_eng';

test('college detail returns through history to the filtered gallery', async ({ page }) => {
  await page.goto('/colleges');
  const search = page.getByPlaceholder('ابحث بالاسم أو المدينة الظاهرة…');
  await search.fill('Engineering');
  await expect(page).toHaveURL(/\/colleges\?q=Engineering$/);
  const results = page.locator('a[href^="/colleges/clg_"]');
  await expect(results).toHaveCount(1);
  await results.first().click();
  await expect(page.getByRole('heading', { level: 1, name: 'كلية الهندسة' })).toBeVisible();
  await page.locator('main').getByRole('link', { name: 'الكليات', exact: true }).press('Enter');
  await expect(page).toHaveURL(/\/colleges\?q=Engineering$/, { timeout: 3_000 });
  await expect(search).toHaveValue('Engineering');
  await expect(results).toHaveCount(1);
  await page.goForward();
  await expect(page).toHaveURL(new RegExp(`${detail}$`));
});

test('a fresh college deep link still offers the unfiltered gallery', async ({ page }) => {
  await page.goto(detail);
  await expect(page.getByRole('heading', { level: 1, name: 'كلية الهندسة' })).toBeVisible();
  await page.locator('main').getByRole('link', { name: 'الكليات', exact: true }).click();
  await expect(page).toHaveURL(/\/colleges$/);
  await expect(page.getByPlaceholder('ابحث بالاسم أو المدينة الظاهرة…')).toHaveValue('');
  await expect(page.locator('a[href^="/colleges/clg_"]')).toHaveCount(3);
});
