import { test, expect } from './fixtures/e2e';

test.use({ e2eRole: 'TEACHER' });

const edits = [
  { name: 'duration changed before the title', label: 'المدة (بالدقائق)', value: '65', close: 'header' },
  { name: 'opening date changed before the title', label: 'يفتح في (اختياري)', value: '2026-04-02T18:30', close: 'escape' },
] as const;

for (const width of [390, 1440]) {
  for (const edit of edits) {
    test(`new exam template guards ${edit.name} at ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: width === 390 ? 844 : 900 });
      await page.goto('/teacher/exams');
      const open = page.getByRole('button', { name: 'قالب اختبار جديد', exact: true });
      const form = page.getByRole('dialog', { name: 'قالب اختبار جديد', exact: true });
      const discard = page.getByRole('dialog', { name: 'تعديلات غير محفوظة', exact: true });
      const title = form.getByRole('textbox', { name: 'عنوان القالب', exact: true });
      const input = form.getByLabel(edit.label, { exact: true });
      const close = async () => {
        if (edit.close === 'header') {
          await form.getByRole('button', { name: 'إغلاق', exact: true }).click();
        } else {
          await title.focus();
          await page.keyboard.press('Escape');
        }
      };

      await open.click();
      await close();
      await expect(form).toBeHidden();
      await expect(discard).toBeHidden();

      await open.click();
      const defaultValue = await input.inputValue();
      await expect(title).toHaveValue('');
      await input.fill(edit.value);
      await expect(input).toHaveValue(edit.value);
      await close();
      await expect(discard).toBeVisible({ timeout: 2000 });
      await discard.getByRole('button', { name: 'متابعة التحرير', exact: true }).click();
      await expect(discard).toBeHidden();
      await expect(input).toHaveValue(edit.value);

      await input.fill(defaultValue);
      await close();
      await expect(form).toBeHidden();
      await expect(discard).toBeHidden();

      await open.click();
      await input.fill(edit.value);
      await close();
      await discard.getByRole('button', { name: 'التخلّي عن التعديلات', exact: true }).click();
      await expect(form).toBeHidden();
      await expect(discard).toBeHidden();
    });
  }
}
