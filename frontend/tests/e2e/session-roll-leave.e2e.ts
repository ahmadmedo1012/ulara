import { test, expect } from './fixtures/e2e';

test.use({ e2eRole: 'TEACHER', themeSeed: 'light' });

const ok = (data: unknown) => ({ status: 200, contentType: 'application/json', body: JSON.stringify({ success: true, data }) });

// Real history and real stacking: jsdom sees neither.
for (const [width, height] of [[1280, 900], [390, 800]] as const) {
  test(`leaving an unsaved roll call by a sidebar link, ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.route('**/api/v1/offerings/*/sessions', (r) => r.fulfill(ok([
      { id: 'ses1', startsAt: '2026-03-01T08:00:00.000Z', endsAt: '2026-03-01T09:00:00.000Z' },
    ])));
    await page.route('**/api/v1/offerings/*/sessions/ses1/attendance', (r) => r.fulfill(ok([
      { studentId: 's1', name: 'متدرّب', status: null },
    ])));
    await page.goto('/teacher/attendance');
    await page.getByRole('button', { name: /^حضور جلسة/ }).click();
    const mark = page.getByRole('combobox', { name: 'حضور متدرّب' });
    await mark.selectOption('ABSENT');

    const follow = async () => {
      const link = page.locator('a[href="/teacher/dashboard"]:visible').first();
      if (width < 920 && !(await link.isVisible())) await page.getByRole('button', { name: /القائمة/ }).first().click();
      await link.click();
    };
    await follow();
    await page.getByRole('button', { name: 'متابعة التسجيل' }).click();
    await expect(page.getByRole('dialog', { name: 'علامات غير محفوظة' })).toHaveCount(0);
    expect(new URL(page.url()).pathname).toBe('/teacher/attendance');

    await follow();
    await page.getByRole('button', { name: 'خروج دون حفظ' }).click();
    await expect(page).toHaveURL(/\/teacher\/dashboard$/);
    // The dialog's own history step must not pull the page back afterwards.
    await page.waitForTimeout(500);
    expect(new URL(page.url()).pathname).toBe('/teacher/dashboard');
  });
}
