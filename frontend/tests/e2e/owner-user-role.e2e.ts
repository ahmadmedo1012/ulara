/**
 * owner-user-role.e2e.ts — the platform's account administration (r380).
 *
 * The web has no "create user" form: accounts are self-registered, so
 * the owner's real account action is the role change + status toggle.
 * Cancel sends nothing; confirm sends exactly one POST with the exact
 * role body.
 */
import { test, expect } from './fixtures/e2e';
import { installStatefulApi, statefulOk } from './fixtures/mock-transport';

test.use({ e2eRole: 'OWNER' });

test.describe('إدارة حسابات المستخدمين (المالك)', () => {
  test('تغيير الدور: الإلغاء لا يرسل شيئًا والتأكيد يرسل نداءً واحدًا بالدور الصحيح', async ({ page }) => {
    const calls: Array<Record<string, unknown>> = [];
    await installStatefulApi(page, [
      {
        method: 'POST',
        pattern: '**/api/v1/owner/users/usr_e2e_student/role',
        fulfill: async ({ route }) => {
          calls.push(route.request().postDataJSON() as Record<string, unknown>);
          await statefulOk(route, { id: 'usr_e2e_student', role: 'TEACHER' });
        },
      },
    ]);
    await page.goto('/owner/users');
    await page.getByRole('button', { name: 'إجراءات أحمد الزاوي' }).click();
    const picker = page.getByLabel('دور أحمد الزاوي');
    await expect(picker).toHaveValue('STUDENT');

    /* cancel path */
    await picker.selectOption('TEACHER');
    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();
    await dialog.getByRole('button', { name: /إلغاء|تراجع/ }).first().click();
    await expect(dialog).toBeHidden();
    expect(calls).toHaveLength(0);

    /* confirm path */
    await picker.selectOption('TEACHER');
    await page.getByRole('dialog').getByRole('button', { name: 'تغيير الدور' }).click();
    await expect.poll(() => calls.length, { timeout: 8000 }).toBe(1);
    expect(calls[0]).toEqual({ role: 'TEACHER' });
  });
});
