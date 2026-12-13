/* r424-F7 VISUAL LOOK — community announcements tab: pinned rows,
 * scope badges, author + date meta, expand doors, at 1440 + 390. */
import { test, expect } from './fixtures/e2e';

const SHOTS = process.env.R424_SHOTS ?? '/tmp/r424-shots';

test.use({ e2eRole: 'STUDENT' });

test('community announcements look — pinned rows and meta', async ({ page }) => {
  await page.goto('/community', { waitUntil: 'domcontentloaded' });
  await page.getByRole('heading', { name: 'المجتمع الجامعي' }).waitFor({ timeout: 15000 });
  await page.waitForTimeout(1500);
  const announcements = page.getByRole('group', { name: 'قائمة الإعلانات' });
  await expect(announcements).toBeVisible();
  await expect(announcements.getByText('فتح باب التقديم لمنافسة الكلّيّات')).toBeVisible();
  await page.screenshot({ path: `${SHOTS}/community-1440.png` });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(900);
  await page.screenshot({ path: `${SHOTS}/community-390.png` });
});
