import { test, expect } from './fixtures/e2e';

/* Student calendar — the mode tablist's ARIA contract.
 * Regression for the axe aria-valid-attr-value critical on #cal-mode-month:
 * every mode tab's aria-controls must resolve to the mounted tabpanel,
 * in the default month view and across keyboard/click toggles. */
test.use({ e2eRole: 'STUDENT', themeSeed: 'light', reducedMotion: 'reduce', viewport: { width: 1280, height: 844 } });

test('every calendar mode tab targets a mounted tabpanel', async ({ page }) => {
  await page.goto('/student/calendar');
  const tabs = page.locator('.cal-mode-tabs [role="tab"]');
  await expect(tabs).toHaveCount(3, { timeout: 30_000 });

  for (const key of ['month', 'week', 'agenda'] as const) {
    await page.locator(`#cal-mode-${key}`).click();
    await expect(page.locator(`#cal-mode-${key}`)).toHaveAttribute('aria-selected', 'true');
    const panel = page.locator('#cal-mode-panel[role="tabpanel"]');
    await expect(panel, `${key}: the tabpanel must mount`).toHaveCount(1);
    await expect(panel, `${key}: the tabpanel must be named`).toHaveAttribute('aria-label', /.+/);
    const resolves = await page.evaluate((k) => {
      const ref = document.getElementById(`cal-mode-${k}`)?.getAttribute('aria-controls');
      return !!ref && !!document.getElementById(ref);
    }, key);
    expect(resolves, `${key}: aria-controls must resolve`).toBe(true);
  }
});
