import { test, expect } from './fixtures/e2e';
import { installStatefulApi, statefulJson } from './fixtures/mock-transport';

const records = Array.from({ length: 11 }, (_value, i) => ({ id: `evidence-${i + 1}`, ownerType: 'SELF_ASSESSMENT', ownerId: 'self-assessment-1', titleAr: i === 10 ? 'سجل أدلة المراجعة الأقدم' : `مرجع المراجعة ${i + 1}`, documentRef: `QA-${i + 1}`, createdAt: new Date(Date.UTC(2026, 10, 20 - i)).toISOString() }));
for (const width of [390, 1440]) {
  test.describe(`institutional quality evidence at ${width}px`, () => {
    test.use({ e2eRole: 'ADMIN', viewport: { width, height: 850 }, reducedMotion: 'reduce' });
    test('browses all evidence in its own section without changing neighboring registers', async ({ page }, testInfo) => {
      const reads: number[] = [];
      const neighboringReads: string[] = [];
      page.on('request', (request) => {
        const url = new URL(request.url());
        if (/\/(?:self-assessments|accreditations)$/.test(url.pathname) && request.method() === 'GET') neighboringReads.push(url.search);
      });
      await installStatefulApi(page, [{ pattern: '**/api/v1/compliance/evidence?*', method: 'GET', fulfill: ({ route, url }) => {
        const pageNo = Number(url.searchParams.get('page') ?? 1);
        const limit = Number(url.searchParams.get('limit') ?? 10);
        reads.push(pageNo);
        return statefulJson(route, 200, { data: records.slice((pageNo - 1) * limit, pageNo * limit), meta: { page: pageNo, limit, total: records.length, totalPages: Math.ceil(records.length / limit) } });
      } }]);
      await page.goto('/institution/quality');
      const evidence = page.locator('section').filter({ has: page.getByRole('heading', { name: 'الأدلة والمستندات', exact: true }) }).last();
      const tail = evidence.getByText('مرجع المراجعة 10', { exact: true });
      await expect(tail).toBeVisible();
      expect([...new Set(reads)]).toEqual([1]);
      const kpi = page.locator('.sg-kpi').filter({ hasText: 'مستندات الأدلة (الاستعلام الحالي)' }).locator('.sg-kpi-value');
      await expect(kpi).toHaveText('11');
      const neighborsOnFirstPage = [...neighboringReads];
      expect(neighborsOnFirstPage.length).toBeGreaterThan(0);
      await tail.scrollIntoViewIfNeeded();
      await page.screenshot({ path: testInfo.outputPath('evidence-first-tail.png'), animations: 'disabled' });
      await evidence.getByRole('button', { name: 'الصفحة 2', exact: true }).click({ timeout: 4000 });
      await expect(evidence.getByText('سجل أدلة المراجعة الأقدم')).toBeVisible();
      await expect(evidence.getByText('مرجع QA-11')).toBeVisible();
      await expect(tail).toHaveCount(0);
      expect([...new Set(reads)]).toEqual([1, 2]);
      await expect(kpi).toHaveText('11');
      expect(neighboringReads).toEqual(neighborsOnFirstPage);
      await evidence.screenshot({ path: testInfo.outputPath('evidence-second.png'), animations: 'disabled' });
      await evidence.getByRole('button', { name: 'الصفحة 1', exact: true }).click();
      await expect(tail).toBeVisible();
    });
  });
}
