/* r424-F7 VISUAL LOOK — quality dashboard (QUALITY role): masthead,
 * bands and queues at 1440 + 390. Counterpart: Linear Insights / Stripe
 * Radar (review-risk scorecards). */
import { test, expect } from './fixtures/e2e';

const SHOTS = process.env.R424_SHOTS ?? '/tmp/r424-shots';

test.use({ e2eRole: 'QUALITY' });

test('quality dashboard look — masthead and bands', async ({ page }) => {
  await page.goto('/quality/dashboard', { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(1800);
  await expect(page.getByRole('heading', { name: /الجودة/ }).first()).toBeVisible({ timeout: 15000 });
  await page.screenshot({ path: `${SHOTS}/quality-1440.png` });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(900);
  await page.screenshot({ path: `${SHOTS}/quality-390.png` });
  // Deep look: scroll to the analytics band (weekly activity / charts)
  // and the alerts rail, then frame the seat below the KPI band.
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.waitForTimeout(700);
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight * 0.35));
  await page.waitForTimeout(1200);
  await page.screenshot({ path: `${SHOTS}/quality-mid-1440.png` });
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight * 0.7));
  await page.waitForTimeout(1200);
  await page.screenshot({ path: `${SHOTS}/quality-deep-1440.png` });
  // Expand the analytics disclosure: weekly activity card first.
  await page.getByText('النشاط الأسبوعي').first().click();
  await page.waitForTimeout(1500);
  await page.screenshot({ path: `${SHOTS}/quality-analytics-1440.png` });
  await page.getByText('تفصيل المؤشرات').first().click();
  await page.waitForTimeout(1500);
  await page.screenshot({ path: `${SHOTS}/quality-detail-1440.png` });
  await page.getByText('توزيع الحضور').first().click();
  await page.waitForTimeout(1500);
  await page.screenshot({ path: `${SHOTS}/quality-dist-1440.png` });
});
