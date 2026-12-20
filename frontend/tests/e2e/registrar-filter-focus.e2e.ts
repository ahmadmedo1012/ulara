import { test, expect } from './fixtures/e2e';

test.use({ e2eRole: 'ADMIN', viewport: { width: 768, height: 900 }, reducedMotion: 'reduce' });

test('course filters show keyboard focus without nesting a second search field', async ({ page }) => {
  await page.goto('/admin/courses');
  const searchBox = page.locator('.admin-students-search');
  const search = searchBox.getByRole('searchbox');
  const faculty = page.locator('select.admin-students-input');
  await expect(search).toBeVisible();
  await search.focus();
  await expect(searchBox).toHaveCSS('outline-style', 'solid');
  await expect(searchBox).toHaveCSS('outline-width', '2px');
  await expect(search).toHaveCSS('outline-style', 'none');
  await expect(search).toHaveCSS('border-inline-start-width', '0px');
  await page.keyboard.press('Tab');
  await expect(faculty).toBeFocused();
  await expect(faculty).toHaveCSS('outline-style', 'solid');
  await expect(faculty).toHaveCSS('outline-width', '2px');
  await expect(searchBox).toHaveCSS('outline-style', 'none');
});
