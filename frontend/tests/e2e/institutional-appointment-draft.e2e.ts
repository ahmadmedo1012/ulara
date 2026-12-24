import type { OrgUnitType, PositionTemplateRow } from '../../src/lib/institutional/types';
import { test, expect } from './fixtures/e2e';
import { installStatefulApi, statefulJson, statefulOk } from './fixtures/mock-transport';

const templates: PositionTemplateRow[] = [
  { id: 'dean', code: 'FACULTY_DEAN', titleAr: 'عميد الكلية', category: 'FACULTY_LEADERSHIP', scopeRequirement: 'FACULTY', isLocalVariant: false, eligibleInstitutionTypeCodes: ['UNIVERSITY'] },
  { id: 'head', code: 'DEPARTMENT_HEAD', titleAr: 'رئيس القسم العلمي', category: 'DEPARTMENT_LEADERSHIP', scopeRequirement: 'SCIENTIFIC_DEPARTMENT', isLocalVariant: false, eligibleInstitutionTypeCodes: [] },
];
const unit = (id: string, type: OrgUnitType, nameAr: string) => ({ unit: { id, type, nameAr, status: 'ACTIVE' }, children: [] });

for (const width of [390, 1440]) {
  test.describe(`new appointment at ${width}px`, () => {
    test.use({ e2eRole: 'ADMIN', viewport: { width, height: 850 }, reducedMotion: 'reduce' });
    test('preserves the draft when switching positions and submits only an explicitly chosen compatible unit', async ({ page }, info) => {
      const writes: unknown[] = [];
      await installStatefulApi(page, [{
        method: 'GET', pattern: '**/api/v1/me/permissions', fulfill: ({ route }) => statefulOk(route, { capabilities: ['APPOINTMENTS_MANAGE'] }),
      }, {
        method: 'GET', pattern: '**/api/v1/catalog/position-templates', fulfill: ({ route }) => statefulOk(route, templates),
      }, {
        method: 'GET', pattern: '**/api/v1/institutional/org-units/tree', fulfill: ({ route }) => statefulOk(route, [unit('test-faculty', 'FACULTY', 'كلية الاختبار'), unit('test-department', 'SCIENTIFIC_DEPARTMENT', 'قسم الاختبار')]),
      }, {
        method: 'POST', pattern: '**/api/v1/institutional/appointments', fulfill: ({ route }) => {
          writes.push(route.request().postDataJSON());
          return statefulJson(route, 201, { data: { id: 'test-appointment' } });
        },
      }]);
      await page.goto('/institution/positions');
      const open = page.getByRole('button', { name: 'تعيين جديد', exact: true });
      await open.click();
      const dialog = page.getByRole('dialog', { name: 'تعيين جديد', exact: true });
      const person = dialog.getByRole('combobox', { name: 'الفرد (شاغل المنصب)', exact: true });
      const position = dialog.getByRole('combobox', { name: 'المنصب', exact: true });
      const scope = dialog.getByRole('combobox', { name: 'الوحدة (نطاق التعيين)', exact: true });
      const authority = dialog.getByRole('textbox', { name: 'جهة التعيين', exact: true });
      const decision = dialog.getByRole('textbox', { name: 'رقم القرار', exact: true });
      const date = dialog.getByLabel(/تاريخ بدء المباشرة/);
      const acting = dialog.getByRole('checkbox', { name: 'تكليف بالوكالة', exact: true });
      const submit = dialog.getByRole('button', { name: 'تسجيل التعيين', exact: true });
      await person.selectOption('person_1');
      await authority.fill('مجلس الاختبار');
      await decision.fill('E24-TEST-2026');
      await date.fill('2026-12-24');
      await acting.check();
      await position.selectOption('FACULTY_DEAN');
      await expect(position).toHaveValue('FACULTY_DEAN', { timeout: 4_000 });
      await scope.selectOption('test-faculty');
      await expect(scope.locator('option[value="test-department"]')).toHaveCount(0);
      await position.selectOption('DEPARTMENT_HEAD');
      await expect(position).toHaveValue('DEPARTMENT_HEAD');
      await expect(scope.locator('option[value="test-faculty"]')).toHaveCount(0);
      await expect(scope).toHaveValue('');
      await submit.click();
      await expect(dialog.getByText('اختر وحدة تناسب المنصب المحدد.', { exact: true })).toBeVisible();
      expect(writes).toEqual([]);
      await expect(person).toHaveValue('person_1');
      await expect(authority).toHaveValue('مجلس الاختبار');
      await expect(decision).toHaveValue('E24-TEST-2026');
      await expect(date).toHaveValue('2026-12-24');
      await expect(acting).toBeChecked();
      await dialog.screenshot({ path: info.outputPath(`${width}-incompatible-unit.png`), animations: 'disabled' });
      await dialog.evaluate((panel) => { panel.scrollTop = 0; });
      await dialog.screenshot({ path: info.outputPath(`${width}-incompatible-unit-top.png`), animations: 'disabled' });

      await position.selectOption('FACULTY_DEAN');
      await expect(scope).toHaveValue('test-faculty');
      await position.selectOption('DEPARTMENT_HEAD');
      await scope.selectOption('test-department');
      await expect(scope).toHaveValue('test-department');
      await expect(scope.locator('option:checked')).toHaveText('قسم علمي — قسم الاختبار');
      await expect(dialog.getByText('اختر وحدة تناسب المنصب المحدد.', { exact: true })).toHaveCount(0);
      await expect(dialog.getByText('هذا المنصب يتطلب وحدة من نوع: قسم علمي.', { exact: true })).toBeVisible();
      await dialog.screenshot({ path: info.outputPath(`${width}-compatible-unit.png`), animations: 'disabled' });
      await dialog.evaluate((panel) => { panel.scrollTop = 0; });
      await dialog.screenshot({ path: info.outputPath(`${width}-compatible-unit-top.png`), animations: 'disabled' });
      await submit.click();
      await expect(dialog).toHaveCount(0);
      const payload = { personId: 'person_1', positionCode: 'DEPARTMENT_HEAD', orgUnitId: 'test-department', appointedByAuthority: 'مجلس الاختبار', decisionNumber: 'E24-TEST-2026', startDate: '2026-12-24', acting: true };
      expect(writes).toEqual([payload]);

      await open.click();
      await expect(position).toHaveValue('');
      await expect(person).toHaveValue('');
      await expect(date).toHaveValue('');
      await position.selectOption('FACULTY_DEAN');
      await scope.selectOption('test-faculty');
      await decision.fill('CANCEL-THIS');
      await dialog.getByRole('button', { name: 'إلغاء', exact: true }).click();
      await open.click();
      await expect(position).toHaveValue('');
      await expect(scope).toHaveValue('');
      await expect(decision).toHaveValue('');
      await expect(scope.locator('option[value="test-department"]')).toHaveCount(1);
      expect(writes).toEqual([payload]);
    });
  });
}
