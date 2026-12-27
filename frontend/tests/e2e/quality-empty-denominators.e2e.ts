import { test, expect } from './fixtures/e2e';
import { QUALITY_ENGAGEMENT, QUALITY_OVERVIEW } from './fixtures/api-fixtures';
import { installStatefulApi } from './fixtures/mock-transport';

const noAttendance = 'لا سجلات حضور';
const noPapers = 'لا بحوث بعد';

for (const width of [390, 1440]) {
  for (const measured of [false, true]) {
    test.describe(`${width}px: ${measured ? 'measured zero' : 'no records'}`, () => {
      test.use({ e2eRole: 'QUALITY', themeSeed: 'dark', reducedMotion: 'reduce', viewport: { width, height: 844 } });
      test.beforeEach(async ({ page }) => {
        await installStatefulApi(page, [
          { method: 'GET', pattern: '**/api/v1/quality/overview', fulfill: ({ route }) => route.fulfill({ json: { data: {
            ...QUALITY_OVERVIEW, attendance: measured ? { LATE: 5 } : {}, papers: measured ? { UPLOADED: 4 } : {},
          } } }) },
          { method: 'GET', pattern: '**/api/v1/quality/engagement', fulfill: ({ route }) => route.fulfill({ json: { data: {
            ...QUALITY_ENGAGEMENT, attendance: { presentRate: 0, lateRate: measured ? 100 : 0, absentRate: 0, total: measured ? 5 : 0 },
          } } }) },
        ]);
      });

      test('dashboard keeps empty attendance and research distinct from measured zero', async ({ page }, testInfo) => {
        await page.goto('/quality/dashboard');
        const attendance = page.getByRole('link', { name: /معدل الحضور/ }).filter({ has: page.locator('.sg-kpi-value') });
        const papers = page.locator('.sg-kpi').filter({ hasText: 'بحوث مكتملة' });
        await expect(attendance).toHaveAttribute('href', '/quality/courses?metric=attendance');
        await expect(attendance.locator('.sg-kpi-value')).toHaveText(measured ? '0٪' : '—', { timeout: 5000 });
        await expect(papers.locator('.sg-kpi-value')).toHaveText(measured ? '0٪' : '—');
        await expect(papers).toContainText(measured ? '0 من 4' : noPapers);
        await expect(attendance).toContainText(measured ? '5 حالات حضور' : noAttendance);
        if (!measured) await expect(attendance.locator('.sg-kpi-delta')).not.toHaveAttribute('data-tone', 'danger');
        await papers.scrollIntoViewIfNeeded();
        await page.screenshot({ path: testInfo.outputPath(`quality-dashboard-kpis-${width}-${measured}.png`) });
        await page.locator('summary').getByText('تفصيل المؤشرات', { exact: true }).click();
        const ledger = page.locator('.qlt-kpi-ledger');
        const attendanceBar = ledger.getByRole('progressbar', { name: 'معدل الحضور التراكمي', exact: true });
        const researchBar = ledger.getByRole('progressbar', { name: 'نسبة البحوث المكتملة التقييم', exact: true });
        if (measured) {
          await expect(attendanceBar).toHaveAttribute('aria-valuenow', '0');
          await expect(researchBar).toHaveAttribute('aria-valuenow', '0');
        } else {
          await expect(attendanceBar).toHaveCount(0);
          await expect(researchBar).toHaveCount(0);
          await expect(ledger).toContainText(noAttendance);
          await expect(ledger).toContainText(noPapers);
        }
        await expect(ledger).toContainText('5,231');
        await expect(ledger).toContainText('1,042');
        await ledger.scrollIntoViewIfNeeded();
        await page.screenshot({ path: testInfo.outputPath(`quality-dashboard-rates-${width}-${measured}.png`) });
        await page.locator('summary').getByText('توزيع الحضور', { exact: true }).click();
        if (!measured) await expect(page.getByRole('table', { name: 'توزيع الحضور', exact: true })).toHaveCount(0);
      });

      test('engagement keeps empty attendance and absence distinct from measured zero', async ({ page }, testInfo) => {
        await page.goto('/quality/engagement');
        const attendance = page.getByRole('link', { name: /معدل الحضور/ });
        await expect(attendance).toHaveAttribute('href', '/quality/courses?metric=attendance');
        await expect(attendance.locator('.sg-kpi-value')).toHaveText(measured ? '0٪' : '—', { timeout: 5000 });
        await expect(attendance).toContainText(measured ? '5 حالات حضور' : noAttendance);
        if (!measured) await expect(attendance.locator('.sg-kpi-delta')).not.toHaveAttribute('data-tone', 'danger');
        await expect(page.getByRole('link', { name: /نسبة مدة الفيديو المُشاهَدة/ })).toHaveAttribute('href', '/quality/courses?metric=completion');
        await attendance.scrollIntoViewIfNeeded();
        await page.screenshot({ path: testInfo.outputPath(`quality-engagement-kpis-${width}-${measured}.png`) });
        const ledger = page.locator('.qlt-progress-list');
        const absence = ledger.getByRole('progressbar', { name: 'نسبة الغياب', exact: true });
        if (measured) {
          await expect(absence).toHaveAttribute('aria-valuenow', '0');
        } else {
          await expect(absence).toHaveCount(0);
          await expect(ledger).toContainText(noAttendance);
        }
        await ledger.scrollIntoViewIfNeeded();
        await page.screenshot({ path: testInfo.outputPath(`quality-engagement-rates-${width}-${measured}.png`) });
      });
    });
  }
}
