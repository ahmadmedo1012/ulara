import { test, expect } from './fixtures/e2e';
import { NOTIFICATIONS } from './fixtures/api-fixtures';
import { installStatefulApi, statefulFail, statefulJson } from './fixtures/mock-transport';

const cases = [
  { role: 'STUDENT', width: 390, path: '/student/alerts', destination: '/student/courses' },
  { role: 'STUDENT', width: 1440, path: '/student/alerts', destination: '/student/courses' },
  { role: 'TEACHER', width: 1440, path: '/teacher/alerts', destination: '/teacher/assignments' },
] as const;

for (const { role, width, path, destination } of cases) {
  test.describe(`${role} personal notifications at ${width}px`, () => {
    test.use({ e2eRole: role, reducedMotion: 'reduce' });

    test('a failed next page preserves loaded notices, and retry appends only the older page', async ({ page }) => {
      await page.setViewportSize({ width, height: width === 390 ? 844 : 900 });
      const original = {
        ...NOTIFICATIONS[0]!, link: destination,
        title: role === 'TEACHER' ? 'واجب جديد بانتظار التصحيح' : NOTIFICATIONS[0]!.title,
      };
      const second = NOTIFICATIONS[1]!;
      const older = { ...NOTIFICATIONS[2]!, title: 'إشعار أقدم' };
      const oldest = { ...older, id: 'older-fixture', title: 'تذكير أقدم' };
      const requests: number[] = [];
      let releaseAutomatic!: () => void;
      const heldAutomatic = new Promise<void>((resolve) => { releaseAutomatic = resolve; });
      let releaseRetry!: () => void;
      const heldRetry = new Promise<void>((resolve) => { releaseRetry = resolve; });
      await installStatefulApi(page, [{
        method: 'GET', pattern: '**/api/v1/notifications?**',
        fulfill: async ({ route, url }) => {
          if (url.searchParams.get('limit') !== '30') { await route.fallback(); return; }
          const currentPage = Number(url.searchParams.get('page'));
          requests.push(currentPage);
          if (currentPage === 2) {
            const visits = requests.filter((p) => p === 2).length;
            if (visits <= 2) {
              if (visits === 2) await heldAutomatic;
              await statefulFail(route, 503, 'SERVICE_UNAVAILABLE', 'تعذّر تحميل الصفحة التجريبية.');
              return;
            }
            await heldRetry;
          }
          await statefulJson(route, 200, {
            data: currentPage === 1 ? [original, second] : [older, oldest],
            meta: { page: currentPage, limit: 30, total: currentPage === 1 ? 34 : 33, totalPages: 2, unread: currentPage === 1 ? 5 : 4 },
          });
        },
      }]);

      try {
        await page.goto(path);
        const region = page.getByRole('region', { name: 'سجل الإشعارات' });
        const notice = region.getByRole('link', { name: original.title });
        const action = region.getByRole('button', { name: `تعليم «${original.title}» كمقروء` });
        const loadMore = region.getByRole('button', { name: 'عرض المزيد' });
        const warning = region.getByRole('status');
        const total = page.locator('.sg-kpi').filter({ hasText: 'إشعارات في السجلّ' }).locator('.sg-kpi-value');
        const unread = page.locator('.sg-kpi').filter({ has: page.getByText('غير مقروءة', { exact: true }) }).locator('.sg-kpi-value');
        await expect(notice).toHaveAttribute('href', destination);
        await loadMore.focus();
        await page.keyboard.press('Enter');
        await expect.poll(() => requests).toEqual([1, 2, 2]);
        await expect(warning).toHaveText('');
        await expect(notice).toBeVisible();
        releaseAutomatic();
        await expect(loadMore).toHaveCount(0);
        await expect(notice).toBeVisible({ timeout: 4000 });
        await expect(warning).toHaveText('تعذّر تحميل الإشعارات الأقدم.');
        await expect(warning.getByRole('button')).toHaveCount(0);
        await expect(warning).not.toHaveAttribute('aria-live');
        await expect(notice).toHaveAttribute('href', destination);
        await expect(action).toBeEnabled();
        await expect(total).toHaveText('34');
        await expect(unread).toHaveText('5');
        const retry = region.getByRole('button', { name: 'إعادة المحاولة' });
        await expect(retry).toBeFocused();
        await page.keyboard.press('Enter');
        await expect.poll(() => requests).toEqual([1, 2, 2, 2]);
        const pendingButton = region.getByRole('button', { name: 'جارٍ التحميل…' });
        await expect(pendingButton).toBeFocused();
        await expect(pendingButton).toHaveAttribute('aria-disabled', 'true');
        await expect(warning).toHaveText('');
        await page.keyboard.press('Enter');
        releaseRetry();
        await expect(region.getByText(oldest.title)).toBeVisible();
        await expect(region.locator('.np-title')).toHaveText([
          `${original.title}غير مقروء`, `${second.title}غير مقروء`, older.title, oldest.title,
        ]);
        await expect(region).toBeFocused();
        await expect(warning).toHaveCount(0);
        await expect(loadMore).toHaveCount(0);
        await expect(retry).toHaveCount(0);
        await expect(total).toHaveText('33');
        await expect(unread).toHaveText('4');
        expect(requests).toEqual([1, 2, 2, 2]);
      } finally {
        releaseAutomatic();
        releaseRetry();
      }
    });
  });
}
