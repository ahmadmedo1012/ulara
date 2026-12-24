import { test, expect } from './fixtures/e2e';
import { installStatefulApi, statefulOk } from './fixtures/mock-transport';

test.use({ e2eRole: 'TEACHER' });

for (const width of [390, 1440]) {
  test(`assignment grading constraints identify the invalid field before creating at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: width === 390 ? 844 : 900 });
    const requests: unknown[] = [];
    await installStatefulApi(page, [{
      method: 'POST', pattern: '**/api/v1/offerings/*/assignments',
      fulfill: async ({ route }) => {
        requests.push(route.request().postDataJSON());
        await statefulOk(route, { id: 'assignment-created' });
      },
    }]);
    await page.goto('/teacher/assignments');
    await page.getByRole('button', { name: 'واجب جديد', exact: true }).click();
    const modal = page.getByRole('dialog', { name: 'إنشاء واجب جديد' });
    const title = modal.getByRole('textbox', { name: 'العنوان', exact: true });
    const due = modal.getByLabel('الموعد النهائي للتسليم');
    const weight = modal.getByRole('spinbutton', { name: 'الوزن (% من الدرجات)' });
    const maxScore = modal.getByRole('spinbutton', { name: 'الدرجة العظمى' });
    const create = modal.getByRole('button', { name: 'إنشاء الواجب', exact: true });
    await title.fill('واجب تجريبي');
    await due.fill('2026-04-02T18:30');
    await weight.fill('101');
    await create.click();
    await expect.soft(weight).toHaveAttribute('aria-invalid', 'true', { timeout: 1500 });
    await expect.soft(weight).toHaveAccessibleDescription('الوزن بين 0 و100.', { timeout: 1500 });
    await expect.soft(modal.getByRole('alert').filter({ hasText: 'الوزن بين 0 و100.' })).toBeVisible({ timeout: 1500 });
    expect(requests).toHaveLength(0);

    await weight.fill('100');
    await expect(weight).not.toHaveAttribute('aria-invalid', 'true');
    await maxScore.fill('0');
    await create.click();
    await expect.soft(maxScore).toHaveAttribute('aria-invalid', 'true', { timeout: 1500 });
    await expect.soft(maxScore).toHaveAccessibleDescription('الدرجة العظمى أكبر من صفر.', { timeout: 1500 });
    await expect.soft(modal.getByRole('alert').filter({ hasText: 'الدرجة العظمى أكبر من صفر.' })).toBeVisible({ timeout: 1500 });
    await expect(weight).not.toHaveAttribute('aria-invalid', 'true');
    await expect(title).toHaveValue('واجب تجريبي');
    await expect(due).toHaveValue('2026-04-02T18:30');
    expect(requests).toHaveLength(0);

    await maxScore.fill('25');
    await create.click();
    await expect(modal).toBeHidden();
    expect(requests).toEqual([expect.objectContaining({ title: 'واجب تجريبي', weight: 100, maxScore: 25 })]);
  });
}
