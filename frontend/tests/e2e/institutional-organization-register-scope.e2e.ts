import { test, expect } from './fixtures/e2e';
import { installStatefulApi, statefulJson, statefulOk } from './fixtures/mock-transport';
import { INSTITUTION_WIRE_TREE } from './fixtures/institutional-fixtures';

const root = INSTITUTION_WIRE_TREE[0]!.unit;
const faculty = INSTITUTION_WIRE_TREE[0]!.children[0]!.unit;
const registers = [
  { path: 'institutional/people', caption: 'أفراد الوحدة', before: 'فرد الرئاسة الاصطناعي', after: 'فرد الكلية الاصطناعي', row: (text: string) => ({ id: text, fullNameAr: text, category: 'ACADEMIC_STAFF', staffStatus: 'ACTIVE' }) },
  { path: 'institutional/appointments', caption: 'تعيينات الوحدة', before: 'ROOT-01', after: 'FAC-02', row: (text: string) => ({ id: text, decisionNumber: text, startDate: '2026-12-01T00:00:00Z', status: 'ACTIVE' }) },
  { path: 'academic/programs', caption: 'برامج الوحدة', before: 'برنامج الرئاسة الاصطناعي', after: 'برنامج الكلية الاصطناعي', row: (text: string) => ({ id: text, nameAr: text, status: 'ACTIVE' }) },
];
for (const width of [390, 1440]) {
  test.describe(`organizational unit dependent registers at ${width}px`, () => {
    test.use({ e2eRole: 'ADMIN', viewport: { width, height: 850 }, reducedMotion: 'reduce' });
    test('does not attribute a previous unit’s rows to a newly selected unit', async ({ page }, testInfo) => {
      let release!: () => void;
      const pending = new Promise<void>((resolve) => { release = resolve; });
      const facultyCalls: string[] = [];
      await installStatefulApi(page, [
        ...[root, faculty].map((unit) => ({ pattern: `**/api/v1/institutional/org-units/${unit.id}`, method: 'GET', fulfill: ({ route }: { route: import('@playwright/test').Route }) => statefulOk(route, { unit: { ...unit, createdAt: '2026-12-01T00:00:00Z' }, ancestors: [] }) })),
        ...registers.map((register) => ({ pattern: `**/api/v1/${register.path}?*`, method: 'GET', fulfill: async ({ route, url }: { route: import('@playwright/test').Route; url: URL }) => {
          const selected = url.searchParams.get('orgUnitId');
          if (selected === faculty.id) { facultyCalls.push(register.path); await pending; }
          const data = selected ? [register.row(selected === faculty.id ? register.after : register.before)] : [];
          return statefulJson(route, 200, { data, meta: { page: 1, limit: 10, total: data.length, totalPages: 1 } });
        } })),
      ]);
      await page.goto(`/institution/organization?unit=${root.id}`);
      for (const r of registers) {
        await expect(page.getByRole('table', { name: r.caption }).getByText(r.before, { exact: true })).toBeVisible();
      }
      await page.locator('.inst-tree-node').filter({ hasText: faculty.nameAr }).click();
      try {
        await expect(page.getByRole('heading', { name: faculty.nameAr, exact: true })).toBeVisible();
        await expect.poll(() => new Set(facultyCalls).size).toBe(3);
        const peopleSection = page.locator('section').filter({ has: page.getByRole('heading', { name: registers[0]!.caption, exact: true }) }).last();
        await peopleSection.screenshot({ path: testInfo.outputPath('new-unit-pending.png'), animations: 'disabled' });
        await expect(page.getByText(registers[0]!.before, { exact: true })).toHaveCount(0, { timeout: 4000 });
        for (const r of registers) await expect(page.getByText(r.before, { exact: true })).toHaveCount(0);
      } finally { release(); }
      for (const r of registers) await expect(page.getByRole('table', { name: r.caption }).getByText(r.after, { exact: true })).toBeVisible();
      const peopleSection = page.locator('section').filter({ has: page.getByRole('heading', { name: registers[0]!.caption, exact: true }) }).last();
      await peopleSection.screenshot({ path: testInfo.outputPath('new-unit-settled.png'), animations: 'disabled' });
    });
  });
}
