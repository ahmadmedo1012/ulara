import { ROUTES } from '../../src/lib/routes';
import { test, expect } from './fixtures/e2e';
import { ok } from './fixtures/mock-transport';

for (const themeSeed of ['light', 'dark'] as const) {
  test.describe(`teacher roster, ${themeSeed}`, () => {
    test.use({ e2eRole: 'TEACHER', themeSeed, reducedMotion: 'reduce' });

    test('student records retain all six fields and only actual risk reads as a warning', async ({ page }) => {
      await page.goto(ROUTES.teacherStudents);
      const ledger = page.getByRole('region', { name: 'قائمة الطلاب', exact: true });
      const healthy = ledger.getByRole('row').filter({ hasText: '2026001' });
      const risk = ledger.getByRole('row').filter({ hasText: '2026003' });
      await expect(healthy.getByRole('link', { name: 'أحمد الزاوي' })).toHaveAttribute('href', `${ROUTES.teacherIntelligence}/offr_e2e_algorithms`);
      await expect(healthy.getByText('جيّد جدّاً')).not.toHaveAttribute('data-tone', 'signal');
      await expect(healthy.getByText('مستقر')).toBeVisible();
      await expect(risk).toHaveAttribute('data-tone', 'warning');
      const warning = risk.getByText('في خطر');
      await expect(warning).toHaveAttribute('data-tone', 'warning');
      await expect.poll(() => warning.evaluate((el) => {
        const probe = document.createElement('span');
        probe.style.color = 'var(--terminal-warning-ink)';
        el.appendChild(probe);
        const matches = getComputedStyle(probe).color === getComputedStyle(el).color;
        probe.remove();
        return matches;
      })).toBe(true);
      await expect(healthy.getByRole('cell')).toHaveCount(6);
      const attendance = healthy.getByText('92٪');
      const average = healthy.getByText('84٪');
      for (const [width, height] of [[390, 844], [430, 932], [768, 1024], [1024, 768], [1440, 900], [1920, 1080]] as const) {
        await page.setViewportSize({ width, height });
        await expect.poll(() => page.evaluate(() => [innerWidth, innerHeight])).toEqual([width, height]);
        await expect(attendance).toBeVisible();
        await expect(average).toBeVisible();
        await expect.poll(() => ledger.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
        await expect.poll(() => page.locator('html').evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
        if (width <= 640) {
          const [att, avg] = await Promise.all([attendance.boundingBox(), average.boundingBox()]);
          expect(Math.abs(att!.y - avg!.y)).toBeLessThanOrEqual(1);
          expect(att!.x - avg!.x).toBeGreaterThan(100);
          const box = (await healthy.getByRole('link').boundingBox())!;
          expect(box.height).toBeGreaterThanOrEqual(44);
          expect(box.width).toBeGreaterThanOrEqual(44);
        }
      }
    });
  });
}

test.describe('teacher roster interactions on a phone', () => {
  test.use({ e2eRole: 'TEACHER', viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' });

  test('sort cycles correctly and the student name still opens the selected offering', async ({ page }) => {
    await page.goto(ROUTES.teacherStudents);
    const rows = page.getByRole('region', { name: 'قائمة الطلاب', exact: true }).getByRole('row').filter({ has: page.getByRole('link') });
    const attendance = page.getByRole('group', { name: 'ترتيب السجلّ' }).getByRole('button', { name: 'الحضور' });
    await expect(rows).toHaveCount(3);
    await attendance.press('Enter');
    await expect(attendance).toHaveAttribute('aria-pressed', 'true');
    await expect(rows.first()).toContainText('أحمد الزاوي');
    await attendance.press('Space');
    await expect(rows.first()).toContainText('يوسف الزاوي');
    await attendance.press('Enter');
    await expect(attendance).toHaveAttribute('aria-pressed', 'false');
    await expect(rows.first()).toContainText('أحمد الزاوي');
    await rows.first().getByRole('link').press('Enter');
    await expect(page).toHaveURL(new RegExp(`${ROUTES.teacherIntelligence}/offr_e2e_algorithms$`));
  });

  test('the selected course shows no empty claim until the roster actually resolves empty', async ({ page }) => {
    let release!: () => void;
    const pending = new Promise<void>((resolve) => { release = resolve; });
    await page.route('**/teacher/offerings/offr_e2e_databases/students', async (route) => {
      await pending;
      await route.fulfill({ json: ok([]) });
    });
    await page.goto(ROUTES.teacherStudents);
    await expect(page.getByRole('heading', { name: /مقدمة في الخوارزميات.*CS-201/ })).toBeVisible();
    await page.getByRole('combobox', { name: 'المقرّر', exact: true }).selectOption('offr_e2e_databases');
    try {
      const heading = page.getByRole('heading', { name: /قواعد البيانات.*CS-310/ });
      await expect(heading).toBeVisible();
      await expect(heading).not.toContainText('لا طلاب مسجَّلين');
      await expect(page.getByText('لا يوجد طلاب مسجَّلون')).toHaveCount(0);
    } finally {
      release();
    }
    await expect(page.getByRole('heading', { name: /قواعد البيانات.*CS-310/ })).toContainText('لا طلاب مسجَّلين');
    await expect(page.getByText('لا يوجد طلاب مسجَّلون')).toBeVisible();
  });
});
