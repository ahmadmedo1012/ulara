import { test, expect } from './fixtures/e2e';
import { installStatefulApi, statefulJson, statefulOk } from './fixtures/mock-transport';

const olderMember = { id: 'member-26', fullNameAr: 'يوسف عضو المجلس', staffStatus: 'ACTIVE' };
const people = Array.from({ length: 25 }, (_, i) => ({ id: `person-${i}`, fullNameAr: `موظف ${i + 1}`, staffStatus: 'ACTIVE' }));
const meetingPath = '/institution/councils/council_1/meetings/meeting_1';
const permissions = { pattern: '**/api/v1/me/permissions', method: 'GET', fulfill: ({ route }: { route: import('@playwright/test').Route }) => statefulOk(route, { capabilities: ['COUNCILS_MANAGE'] }) };

for (const width of [390, 1440]) {
  test.describe(`institutional attendance at ${width}px`, () => {
    test.use({ e2eRole: 'ADMIN', viewport: { width, height: 850 }, reducedMotion: 'reduce' });

    test('can reach a valid council member listed after the first 25 people', async ({ page }, testInfo) => {
      const saved: unknown[] = [];
      const reads: Array<{ q: string | null; page: number; limit: number; status: string | null }> = [];
      await installStatefulApi(page, [permissions,
        { pattern: '**/api/v1/institutional/people?*', method: 'GET', fulfill: ({ route, url }) => {
          const pageNo = Number(url.searchParams.get('page') ?? 1);
          const limit = Number(url.searchParams.get('limit') ?? 100);
          const q = url.searchParams.get('q');
          reads.push({ q, page: pageNo, limit, status: url.searchParams.get('status') });
          const data = [...people, olderMember].filter((p) => !q || p.fullNameAr.includes(q));
          return statefulJson(route, 200, { data: data.slice((pageNo - 1) * limit, pageNo * limit), meta: { page: pageNo, limit, total: data.length, totalPages: Math.ceil(data.length / limit) } });
        } },
        { pattern: '**/api/v1/governance/councils/council_1', method: 'GET', fulfill: ({ route }) => statefulOk(route, { id: 'council_1', nameAr: 'مجلس المؤسسة', type: 'INSTITUTION', status: 'ACTIVE', memberships: [{ id: 'membership-26', personId: olderMember.id, person: olderMember, role: 'MEMBER', status: 'ACTIVE', startDate: '2026-01-01' }] }) },
        { pattern: '**/api/v1/governance/meetings/meeting_1/attendance', method: 'POST', fulfill: ({ route }) => {
          saved.push(route.request().postDataJSON());
          return statefulOk(route, []);
        } },
      ]);
      await page.goto(meetingPath);
      const save = page.getByRole('button', { name: 'حفظ الحضور' });
      await expect(save).toBeVisible();
      await save.scrollIntoViewIfNeeded();
      await page.screenshot({ path: testInfo.outputPath('attendance-controls.png'), animations: 'disabled' });
      const editor = page.locator('section').filter({ has: page.getByRole('heading', { name: 'الحضور', exact: true }) }).last();
      const member = editor.getByRole('group', { name: 'حضور يوسف عضو المجلس', exact: true });
      const first = editor.getByRole('group', { name: 'حضور موظف 1', exact: true });
      const firstKind = editor.getByRole('group', { name: 'صنف المشاركة: موظف 1', exact: true });
      await firstKind.getByRole('button', { name: 'ضيف' }).click();
      await first.getByRole('button', { name: 'بعذر' }).click();
      await expect(member).toHaveCount(0);
      await editor.getByRole('button', { name: 'الصفحة 2', exact: true }).click({ timeout: 4000 });
      await member.getByRole('button', { name: 'حاضر', exact: true }).click();
      await member.scrollIntoViewIfNeeded();
      await page.screenshot({ path: testInfo.outputPath('attendance-page-two.png'), animations: 'disabled' });
      const find = editor.getByRole('searchbox', { name: 'البحث عن مشارك في الحضور' });
      await find.fill('يوسف');
      await find.press('Enter');
      await expect.poll(() => reads.some((r) => r.q === 'يوسف' && r.page === 1 && r.limit === 25 && r.status === 'ACTIVE')).toBe(true);
      const present = member.getByRole('button', { name: 'حاضر', exact: true });
      await expect(present).toHaveAttribute('aria-pressed', 'true');
      await find.scrollIntoViewIfNeeded();
      await page.screenshot({ path: testInfo.outputPath('attendance-search.png'), animations: 'disabled' });
      await find.fill('');
      await find.press('Enter');
      await expect(firstKind.getByRole('button', { name: 'ضيف' })).toHaveAttribute('aria-pressed', 'true');
      await expect(first.getByRole('button', { name: 'بعذر' })).toHaveAttribute('aria-pressed', 'true');
      await save.click();
      await expect.poll(() => saved).toEqual([{ records: [
        { personId: people[0]!.id, status: 'EXCUSED', attendeeKind: 'GUEST' },
        { personId: olderMember.id, status: 'PRESENT', attendeeKind: 'MEMBER' },
      ] }]);
      expect(reads.some((r) => r.q === null && r.page === 1 && r.limit === 100 && r.status === 'ACTIVE')).toBe(true);
      expect(reads.some((r) => r.q === null && r.page === 2 && r.limit === 25 && r.status === 'ACTIVE')).toBe(true);
    });

  });
}

test.describe('institutional attendance bulk limit', () => {
  test.use({ e2eRole: 'ADMIN', viewport: { width: 1440, height: 850 }, reducedMotion: 'reduce' });
  test('keeps a draft within the server batch limit and lets the remaining person be recorded after save', async ({ page }) => {
    const directory = Array.from({ length: 201 }, (_, i) => ({ id: `attendee-${i + 1}`, fullNameAr: `مشارك ${i + 1}`, staffStatus: 'ACTIVE' }));
    const writes: number[] = [];
    await installStatefulApi(page, [permissions,
      { pattern: '**/api/v1/institutional/people?*', method: 'GET', fulfill: ({ route, url }) => {
        const n = Number(url.searchParams.get('page') ?? 1);
        const limit = Number(url.searchParams.get('limit') ?? 100);
        return statefulJson(route, 200, { data: directory.slice((n - 1) * limit, n * limit), meta: { page: n, limit, total: directory.length, totalPages: Math.ceil(directory.length / limit) } });
      } },
      { pattern: '**/api/v1/governance/meetings/meeting_1/attendance', method: 'POST', fulfill: ({ route }) => {
        writes.push((route.request().postDataJSON() as { records: unknown[] }).records.length);
        return statefulOk(route, []);
      } },
    ]);
    await page.goto(meetingPath);
    const editor = page.locator('section').filter({ has: page.getByRole('heading', { name: 'الحضور', exact: true }) }).last();
    for (let n = 1; n <= 8; n += 1) {
      if (n > 1) await editor.getByRole('button', { name: 'الصفحة التالية', exact: true }).click();
      await expect(editor.getByRole('group', { name: `حضور مشارك ${25 * (n - 1) + 1}`, exact: true })).toBeVisible();
      const visible = editor.getByRole('button', { name: 'حاضر', exact: true });
      await expect(visible).toHaveCount(25);
      await visible.evaluateAll((buttons) => buttons.forEach((button) => (button as HTMLButtonElement).click()));
    }
    await expect(editor.getByText(/بلغت الحد الأقصى/)).toBeVisible();
    await editor.getByRole('button', { name: 'الصفحة التالية', exact: true }).click();
    const last = editor.getByRole('group', { name: 'حضور مشارك 201', exact: true }).getByRole('button', { name: 'حاضر', exact: true });
    await expect(last).toBeDisabled();
    const save = editor.getByRole('button', { name: 'حفظ الحضور' });
    await save.click();
    await expect.poll(() => writes).toEqual([200]);
    await expect(last).toBeEnabled();
    await last.click();
    await save.click();
    await expect.poll(() => writes).toEqual([200, 1]);
  });
});
