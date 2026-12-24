import { test, expect } from './fixtures/e2e';
import { installStatefulApi, statefulOk } from './fixtures/mock-transport';

const old = { id: 'meeting-previous', councilId: 'council_1', seqNumber: 1, status: 'SCHEDULED', scheduledAt: '2026-12-28T16:20:00Z', location: 'قاعة الاختبار' };
const created = { id: 'meeting-new', councilId: 'council_1', seqNumber: 2, status: 'SCHEDULED' };
for (const width of [390, 1440]) {
  test.describe(`council meeting time at ${width}px`, () => {
    test.use({ e2eRole: 'ADMIN', viewport: { width, height: 850 }, reducedMotion: 'reduce', timezoneId: 'America/Los_Angeles' });
    test('shows council meeting times and schedules a precise Tripoli wall time', async ({ page }, testInfo) => {
      let scheduledAt: string | undefined;
      await installStatefulApi(page, [
        { pattern: '**/api/v1/me/permissions', method: 'GET', fulfill: ({ route }) => statefulOk(route, { capabilities: ['COUNCILS_MANAGE'] }) },
        { pattern: '**/api/v1/governance/councils/council_1/meetings*', method: 'GET', fulfill: ({ route }) => statefulOk(route, [old]) },
        { pattern: '**/api/v1/governance/councils/council_1/meetings', method: 'POST', fulfill: ({ route }) => {
          scheduledAt = (route.request().postDataJSON() as { scheduledAt: string }).scheduledAt;
          return statefulOk(route, { ...created, scheduledAt });
        } },
        { pattern: '**/api/v1/governance/meetings/meeting-new', method: 'GET', fulfill: ({ route }) => statefulOk(route, { meeting: { ...created, scheduledAt }, agendaItems: [], attendance: [], resolutions: [], minutes: null, documents: [] }) },
      ]);
      await page.goto('/institution/councils/council_1');
      const table = page.getByRole('table', { name: 'اجتماعات المجلس', exact: true });
      await expect(table.getByText(old.location)).toBeVisible();
      await table.screenshot({ path: testInfo.outputPath('council-register.png'), animations: 'disabled' });
      await page.getByRole('button', { name: 'جدولة اجتماع', exact: true }).click();
      const dialog = page.getByRole('dialog');
      await dialog.screenshot({ path: testInfo.outputPath('schedule-dialog.png'), animations: 'disabled' });
      const input = dialog.locator('input[id="inst-f-scheduledAt"]');
      await expect(input).toHaveAttribute('type', 'datetime-local', { timeout: 4000 });
      await expect(table.locator('time')).toHaveAttribute('datetime', old.scheduledAt);
      await expect(table.locator('time')).toContainText('18:20');
      await input.fill('2026-12-28T00:35');
      await dialog.screenshot({ path: testInfo.outputPath('schedule-filled.png'), animations: 'disabled' });
      await dialog.getByRole('button', { name: /جدولة/ }).click();
      await expect(page).toHaveURL(/\/meetings\/meeting-new$/);
      expect(scheduledAt).toBe('2026-12-27T22:35:00.000Z');
      const time = page.locator('time').filter({ hasText: '00:35' });
      await expect(time).toBeVisible();
      await expect(time).toHaveAttribute('datetime', scheduledAt!);
      const heading = page.getByRole('heading').first();
      await heading.scrollIntoViewIfNeeded();
      await page.screenshot({ path: testInfo.outputPath('new-meeting-time.png'), animations: 'disabled' });
    });
  });
}
