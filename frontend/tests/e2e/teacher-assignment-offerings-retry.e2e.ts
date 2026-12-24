import { test, expect } from './fixtures/e2e';
import { TEACHER_OFFERINGS } from './fixtures/api-fixtures';
import { installStatefulApi, statefulFail, statefulOk } from './fixtures/mock-transport';

const noOfferings = 'لا توجد مقرّرات مرتبطة بحسابك. تواصل مع المسجل العام.';

test.use({ e2eRole: 'TEACHER' });

for (const width of [390, 1440]) {
  test(`assignment course picker reports unavailable data and retries without losing the draft at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: width === 390 ? 844 : 900 });
    let releaseRead!: () => void;
    const initialRead = new Promise<void>((resolve) => { releaseRead = resolve; });
    let reads = 0;
    let failedReads = 0;
    let recoveryReads = 0;
    let recovered = false;
    page.on('response', (response) => {
      if (response.status() === 503 && new URL(response.url()).pathname === '/api/v1/teacher/me/offerings') {
        failedReads += 1;
      }
    });
    const creates: Array<{ path: string; body: unknown }> = [];
    await installStatefulApi(page, [
      {
        method: 'GET',
        pattern: '**/api/v1/teacher/me/offerings',
        fulfill: async ({ route }) => {
          reads += 1;
          if (recovered) {
            recoveryReads += 1;
            await statefulOk(route, TEACHER_OFFERINGS);
          } else {
            await initialRead;
            await statefulFail(route, 503, 'SERVICE_UNAVAILABLE', 'تعذّر تحميل المقرّرات التجريبية.');
          }
        },
      },
      {
        method: 'POST',
        pattern: '**/api/v1/offerings/*/assignments',
        fulfill: async ({ route }) => {
          creates.push({ path: new URL(route.request().url()).pathname, body: route.request().postDataJSON() });
          await statefulOk(route, { id: 'assignment-created' });
        },
      },
    ]);
    try {
      await page.goto('/teacher/assignments');
      await page.getByRole('button', { name: 'واجب جديد', exact: true }).click();
      const modal = page.getByRole('dialog', { name: 'إنشاء واجب جديد' });
      const picker = modal.getByRole('combobox', { name: 'المقرّر', exact: true });
      const title = modal.getByRole('textbox', { name: 'العنوان' });
      const due = modal.getByLabel('الموعد النهائي للتسليم');
      const description = modal.getByRole('textbox', { name: 'الوصف (اختياري)' });
      const create = modal.getByRole('button', { name: 'إنشاء الواجب', exact: true });
      await expect.poll(() => reads).toBeGreaterThan(0);
      await expect.soft(modal.getByText(noOfferings, { exact: true })).toBeHidden({ timeout: 1200 });
      await expect.soft(modal.getByRole('status')).toHaveText('جارٍ تحميل المقرّرات…', { timeout: 1200 });
      await expect(picker).toBeDisabled();
      await expect.soft(create).toBeDisabled({ timeout: 1200 });
      await title.fill('واجب تجريبي');
      await due.fill('2026-12-30T18:30');
      await description.fill('تعليمات للتسليم');

      releaseRead();
      await expect.poll(() => failedReads).toBe(2); // The existing automatic retry also fails.
      await expect(modal.getByRole('alert')).toContainText('تعذّر تحميل المقرّرات.', { timeout: 4000 });
      await expect(modal.getByText(noOfferings, { exact: true })).toBeHidden();
      await expect(picker).toBeDisabled();
      await expect(create).toBeDisabled();
      expect(creates).toHaveLength(0);

      recovered = true;
      await modal.getByRole('button', { name: 'إعادة تحميل المقرّرات', exact: true }).click();
      await expect(picker).toBeEnabled();
      await expect(modal.getByRole('alert')).toBeHidden();
      await expect(title).toHaveValue('واجب تجريبي');
      await expect(due).toHaveValue('2026-12-30T18:30');
      await expect(description).toHaveValue('تعليمات للتسليم');
      expect(recoveryReads).toBe(1);
      await picker.selectOption(TEACHER_OFFERINGS[1]!.id);
      await create.click();
      await expect(modal).toBeHidden();
      expect(creates).toEqual([{
        path: `/api/v1/offerings/${TEACHER_OFFERINGS[1]!.id}/assignments`,
        body: expect.objectContaining({ title: 'واجب تجريبي', description: 'تعليمات للتسليم' }),
      }]);
    } finally {
      releaseRead();
    }
  });
}

test('assignment course picker gives the existing warning only for a successful empty list', async ({ page }) => {
  await installStatefulApi(page, [{
    method: 'GET',
    pattern: '**/api/v1/teacher/me/offerings',
    fulfill: ({ route }) => statefulOk(route, []),
  }]);
  await page.goto('/teacher/assignments');
  await page.getByRole('button', { name: 'واجب جديد', exact: true }).click();
  const modal = page.getByRole('dialog', { name: 'إنشاء واجب جديد' });
  await expect(modal.getByRole('alert')).toHaveText(noOfferings);
  await expect(modal.getByRole('button', { name: 'إعادة تحميل المقرّرات', exact: true })).toBeHidden();
  await expect(modal.getByRole('combobox', { name: 'المقرّر', exact: true })).toBeDisabled();
  await expect(modal.getByRole('button', { name: 'إنشاء الواجب', exact: true })).toBeDisabled();
});
