import { test, expect } from './fixtures/e2e';
import { installStatefulApi, statefulFail, statefulJson, statefulOk } from './fixtures/mock-transport';

const meetings = Array.from({ length: 21 }, (_, i) => ({ id: `meeting-${i + 1}`, councilId: 'council_1', seqNumber: 21 - i, location: i === 20 ? 'قاعة الاجتماع الأقدم' : `قاعة اجتماع ${i + 1}`, status: 'HELD', scheduledAt: new Date(Date.UTC(2026, 11, 25 - i, 10)).toISOString() }));
for (const width of [390, 1440]) {
  test.describe(`council meeting ledger at ${width}px`, () => {
    test.use({ e2eRole: 'ADMIN', viewport: { width, height: 850 }, reducedMotion: 'reduce' });
    test('opens the older meeting beyond the first page', async ({ page }, testInfo) => {
      const reads: number[] = [];
      let recover = false;
      await installStatefulApi(page, [
        { pattern: '**/api/v1/governance/councils/council_1/meetings*', method: 'GET', fulfill: ({ route, url }) => {
          const n = Number(url.searchParams.get('page') ?? 1);
          const limit = Number(url.searchParams.get('limit') ?? 20);
          reads.push(n);
          expect(limit).toBe(20);
          if (n === 2 && !recover) return statefulFail(route, 503, 'DB_UNAVAILABLE', 'تعذّر تحميل اجتماعات المجلس مؤقتًا');
          return statefulJson(route, 200, { data: meetings.slice((n - 1) * limit, n * limit), meta: { page: n, limit, total: meetings.length, totalPages: Math.ceil(meetings.length / limit) } });
        } },
        { pattern: '**/api/v1/governance/meetings/meeting-21', method: 'GET', fulfill: ({ route }) => statefulOk(route, { meeting: meetings.at(-1), agendaItems: [], attendance: [], resolutions: [], minutes: null, documents: [] }) },
      ]);
      await page.goto('/institution/councils/council_1');
      const table = page.getByRole('table', { name: 'اجتماعات المجلس', exact: true });
      const tail = table.getByText('قاعة اجتماع 20', { exact: true });
      await expect(tail).toBeVisible();
      await expect(table.getByText('قاعة الاجتماع الأقدم', { exact: true })).toHaveCount(0);
      await tail.scrollIntoViewIfNeeded();
      await page.screenshot({ path: testInfo.outputPath('first-page-tail.png'), animations: 'disabled' });
      const ledger = page.locator('section').filter({ has: page.getByRole('heading', { name: 'الاجتماعات', exact: true }) }).last();
      await ledger.getByRole('button', { name: 'الصفحة 2', exact: true }).click({ timeout: 4000 });
      const failure = ledger.getByRole('alert').filter({ hasText: 'تعذّر تحميل اجتماعات المجلس مؤقتًا' });
      await expect(failure).toBeVisible();
      await expect(tail).toHaveCount(0);
      await expect(ledger.getByRole('button', { name: 'الصفحة 1', exact: true })).toBeEnabled();
      await ledger.screenshot({ path: testInfo.outputPath('later-page-error.png'), animations: 'disabled' });
      recover = true;
      await failure.getByRole('button', { name: 'إعادة المحاولة', exact: true }).click();
      const older = table.getByRole('button').filter({ hasText: 'قاعة الاجتماع الأقدم' });
      await expect(older).toBeVisible();
      await expect(tail).toHaveCount(0);
      expect([...new Set(reads)]).toEqual([1, 2]);
      await ledger.screenshot({ path: testInfo.outputPath('older-meeting.png'), animations: 'disabled' });
      await older.click();
      await expect(page).toHaveURL(/\/meetings\/meeting-21$/);
      await expect(page.getByText(/قاعة الاجتماع الأقدم/)).toBeVisible();
    });
  });
}
