import { test, expect } from './fixtures/e2e';
import { installStatefulApi, statefulJson, statefulOk } from './fixtures/mock-transport';
import { CREDENTIAL_TYPES_CATALOG, INSTITUTION_PROGRAMS_PAGE } from './fixtures/institutional-fixtures';

const rejection = 'رمز البرنامج مسجّل بالفعل';
const draft = {
  code: 'E25-TEST', nameAr: 'برنامج الاختبار', kind: 'ACADEMIC',
  durationMonths: '48', totalCreditHours: '136', approvalRef: 'E25-APPROVAL',
};
const testProgramId = INSTITUTION_PROGRAMS_PAGE.data[0]!.id;

for (const width of [390, 1440]) {
  test.describe(`new program at ${width}px`, () => {
    test.use({ e2eRole: 'ADMIN', viewport: { width, height: 850 }, reducedMotion: 'reduce' });
    for (const mode of ['late catalog', 'rejected save'] as const) {
      test(`preserves the draft after a ${mode}`, async ({ page }, info) => {
        let releaseCatalog!: () => void;
        const waitForCatalog = new Promise<void>((resolve) => { releaseCatalog = resolve; });
        const writes: unknown[] = [];
        await installStatefulApi(page, [{
          method: 'GET', pattern: '**/api/v1/me/permissions',
          fulfill: ({ route }) => statefulOk(route, { capabilities: ['PROGRAMS_MANAGE'] }),
        }, {
          method: 'GET', pattern: '**/api/v1/catalog/credential-types',
          fulfill: async ({ route }) => {
            if (mode === 'late catalog') await waitForCatalog;
            await statefulOk(route, CREDENTIAL_TYPES_CATALOG);
          },
        }, {
          method: 'POST', pattern: '**/api/v1/academic/programs',
          fulfill: ({ route }) => {
            writes.push(route.request().postDataJSON());
            if (mode === 'rejected save' && writes.length === 1) {
              return statefulJson(route, 409, { error: { message: rejection } });
            }
            return statefulJson(route, 201, { data: { id: testProgramId } });
          },
        }]);
        await page.goto('/institution/programs');
        const open = page.getByRole('button', { name: 'برنامج جديد', exact: true });
        await open.click();
        const dialog = page.getByRole('dialog', { name: 'برنامج جديد', exact: true });
        const code = dialog.getByRole('textbox', { name: 'رمز البرنامج' });
        const name = dialog.getByRole('textbox', { name: 'اسم البرنامج' });
        const kind = dialog.getByRole('combobox', { name: 'طبيعة البرنامج' });
        const credential = dialog.getByRole('combobox', { name: 'الشهادة الممنوحة' });
        const bachelor = credential.locator('option[value="BACHELOR"]');
        const duration = dialog.getByRole('spinbutton', { name: 'المدة (بالأشهر)', exact: true });
        const credits = dialog.getByRole('spinbutton', { name: 'إجمالي الساعات المعتمدة', exact: true });
        const approval = dialog.getByRole('textbox', { name: 'مرجع الاعتماد' });
        const submit = dialog.getByRole('button', { name: 'إنشاء', exact: true });

        if (mode === 'rejected save') await expect(bachelor).toHaveCount(1);
        await code.fill(draft.code);
        await name.fill(draft.nameAr);
        await kind.selectOption(draft.kind);
        await duration.fill(draft.durationMonths);
        await credits.fill(draft.totalCreditHours);
        await approval.fill(draft.approvalRef);
        if (mode === 'late catalog') {
          await expect(bachelor).toHaveCount(0);
          releaseCatalog();
          await expect(bachelor).toHaveText('درجة البكالوريوس');
        } else {
          await credential.selectOption('BACHELOR');
          await submit.click();
          await expect.poll(() => writes.length).toBe(1);
          await expect(submit).toBeEnabled();
        }

        await expect(code).toHaveValue(draft.code, { timeout: 5_000 });
        await expect(name).toHaveValue(draft.nameAr);
        await expect(kind).toHaveValue(draft.kind);
        await expect(duration).toHaveValue(draft.durationMonths);
        await expect(credits).toHaveValue(draft.totalCreditHours);
        await expect(approval).toHaveValue(draft.approvalRef);
        if (mode === 'late catalog') {
          await expect(credential).toHaveValue('');
          expect(writes).toEqual([]);
          await dialog.evaluate((panel) => { panel.scrollTop = 0; });
          await dialog.screenshot({ path: info.outputPath(`${width}-catalog-loaded.png`), animations: 'disabled' });
          await submit.click();
          await expect.poll(() => writes).toEqual([draft]);
        } else {
          await expect(credential).toHaveValue('BACHELOR');
          const error = dialog.getByText(rejection, { exact: true });
          await expect(error).toBeVisible();
          await error.scrollIntoViewIfNeeded();
          await dialog.screenshot({ path: info.outputPath(`${width}-retry-error.png`), animations: 'disabled' });
          await dialog.evaluate((panel) => { panel.scrollTop = 0; });
          await dialog.screenshot({ path: info.outputPath(`${width}-retry-draft.png`), animations: 'disabled' });
          await code.fill('E25-CORRECTED');
          await submit.click();
          await expect.poll(() => writes).toEqual([
            { ...draft, credentialTypeCode: 'BACHELOR' },
            { ...draft, code: 'E25-CORRECTED', credentialTypeCode: 'BACHELOR' },
          ]);
        }
        await expect(page).toHaveURL(new RegExp(`/institution/programs/${testProgramId}$`));
        await expect(dialog).toHaveCount(0);
      });
    }
  });
}
