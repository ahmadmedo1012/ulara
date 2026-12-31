import { test, expect } from './fixtures/e2e';

/* A dialog whose <form> sits between .modal-card and .modal-body must still
   scroll its body and keep the footer actions on screen. */
for (const [width, height] of [[390, 844], [740, 320], [1280, 720]] as const) {
  test.describe(`teacher dialogs at ${width}x${height}`, () => {
    test.use({ e2eRole: 'TEACHER', reducedMotion: 'reduce', viewport: { width, height } });
    for (const [opener, submit] of [['واجب جديد', 'إنشاء الواجب'], ['^تصحيح$', 'حفظ الدرجة']] as const) {
      test(`${submit} stays reachable`, async ({ page }) => {
        await page.goto('/teacher/assignments');
        await page.getByRole('button', { name: new RegExp(opener) }).first().click();
        const dialog = page.getByRole('dialog');
        await expect(dialog.getByRole('button', { name: submit })).toBeInViewport({ ratio: 1 });
        const last = dialog.locator('.modal-body').locator('input, select, textarea').last();
        await last.scrollIntoViewIfNeeded();
        await expect(last).toBeInViewport({ ratio: 0.9 });
      });
    }
  });
}
