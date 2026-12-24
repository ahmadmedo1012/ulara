import { expect, test } from './fixtures/e2e';

const title = 'إشعار تجريبي بعد إعادة المحاولة';

for (const width of [390, 1440]) {
  test.describe(`${width}px topbar notification recovery`, () => {
    test.use({ e2eRole: 'STUDENT', viewport: { width, height: 844 }, themeSeed: 'dark', reducedMotion: 'reduce' });

    for (const moveFocus of [false, true]) {
      test(moveFocus ? 'a retry does not take focus back after Tab' : 'keyboard Retry keeps focus in the recovered panel', async ({ page }, info) => {
        let initialRequests = 0;
        let retryRequests = 0;
        let retryArmed = false;
        let release = () => {};
        const ready = new Promise<void>(resolve => { release = resolve; });
        await page.route('**/api/v1/notifications?*', async route => {
          const limit = new URL(route.request().url()).searchParams.get('limit');
          if (limit === '1') {
            await route.fulfill({ json: { data: [], meta: { unread: 0 } } });
          } else if (limit === '50') {
            // Vite dev runs React StrictMode: the mount request can be
            // cancelled and reissued before the user ever reaches Retry.
            if (!retryArmed) {
              initialRequests += 1;
              await route.fulfill({ status: 429, json: { error: { message: 'Fixture list unavailable' } } });
              return;
            }
            retryRequests += 1;
            await ready;
            await route.fulfill({ json: { data: [{
              id: 'notification-retry-focus', type: 'ACADEMIC', title, body: 'نص تجريبي',
              createdAt: '2026-03-15T08:00:00.000Z', readAt: '2026-03-15T08:30:00.000Z', link: '/student/schedule',
            }] } });
          } else {
            await route.fallback();
          }
        });

        try {
          await page.goto('/student/dashboard');
          await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
          const bell = page.getByRole('banner').getByRole('button', { name: 'الإشعارات', exact: true });
          await bell.focus();
          await page.keyboard.press('Enter');
          const panel = page.getByRole('dialog', { name: 'الإشعارات', exact: true });
          const retry = panel.getByRole('button', { name: 'إعادة المحاولة', exact: true });
          const close = panel.getByRole('button', { name: 'إغلاق', exact: true });
          const viewAll = panel.getByRole('link', { name: 'عرض جميع الإشعارات', exact: true });
          await expect(retry).toBeVisible();
          for (let i = 0; i < 3 && !(await retry.evaluate(el => document.activeElement === el)); i += 1) {
            await page.keyboard.press('Tab');
          }
          await expect(retry).toBeFocused();
          expect(initialRequests).toBeGreaterThan(0);
          expect(retryRequests).toBe(0);
          retryArmed = true;
          await page.keyboard.press('Enter');
          await expect.poll(() => retryRequests).toBe(1);
          if (moveFocus) {
            for (let i = 0; i < 3 && !(await viewAll.evaluate(el => document.activeElement === el)); i += 1) {
              await page.keyboard.press('Tab');
            }
            await expect(viewAll).toBeFocused();
          }
          release();
          const item = panel.getByRole('button', { name: new RegExp(title) });
          await expect(item).toBeVisible();
          const active = await panel.evaluate(el => ({ tag: document.activeElement?.tagName, className: document.activeElement?.className, inPanel: el.contains(document.activeElement) }));
          console.log('NOTIFICATION_RETRY_FOCUS ' + JSON.stringify({ width, moveFocus, initialRequests, retryRequests, active }));
          await page.screenshot({ path: info.outputPath('after-retry.png'), animations: 'disabled' });
          if (moveFocus) {
            await expect(viewAll).toBeFocused({ timeout: 1500 });
            await page.keyboard.press('Escape');
            await expect(panel).toBeHidden();
            await expect(bell).toBeFocused();
          } else {
            await expect(close).toBeFocused({ timeout: 1500 });
            await page.keyboard.press('Tab');
            await expect(item).toBeFocused();
            await page.keyboard.press('Enter');
            await expect(page).toHaveURL(/\/student\/schedule$/);
            await expect(panel).toBeHidden();
          }
          expect(retryRequests).toBe(1);
        } finally {
          release();
        }
      });
    }
  });
}
