import { test, expect } from './fixtures/e2e';
import { installStatefulApi, statefulFail, statefulJson, statefulOk } from './fixtures/mock-transport';

const guest = { id: 'guest-1', fullNameAr: 'مريم الضيفة', staffStatus: 'ACTIVE' };
const meetingPath = '/institution/councils/council_1/meetings/meeting_1';
const permissions = { pattern: '**/api/v1/me/permissions', method: 'GET', fulfill: ({ route }: { route: import('@playwright/test').Route }) => statefulOk(route, { capabilities: ['COUNCILS_MANAGE'] }) };

for (const width of [390, 1440]) {
  test.describe(`institutional attendance at ${width}px`, () => {
    test.use({ e2eRole: 'ADMIN', viewport: { width, height: 850 }, reducedMotion: 'reduce' });

    test('changing a recorded guest status retains the recorded guest classification', async ({ page }, testInfo) => {
      let status = 'PRESENT';
      const saved: unknown[] = [];
      await installStatefulApi(page, [permissions,
        { pattern: '**/api/v1/institutional/people?*', method: 'GET', fulfill: ({ route }) => statefulJson(route, 200, { data: [guest], meta: { page: 1, limit: 100, total: 1, totalPages: 1 } }) },
        { pattern: '**/api/v1/governance/meetings/meeting_1', method: 'GET', fulfill: ({ route }) => statefulOk(route, { meeting: { id: 'meeting_1', councilId: 'council_1', seqNumber: 1, status: 'HELD', scheduledAt: '2026-11-10T10:00:00Z' }, agendaItems: [], attendance: [{ id: 'attendance-guest-1', meetingId: 'meeting_1', personId: guest.id, person: guest, attendeeKind: 'GUEST', status }], resolutions: [], minutes: null, documents: [] }) },
        { pattern: '**/api/v1/governance/meetings/meeting_1/attendance', method: 'POST', fulfill: ({ route }) => {
          const body = route.request().postDataJSON() as { records: Array<{ status: string; attendeeKind: string }> };
          saved.push(body);
          const record = body.records[0]!;
          if (record.attendeeKind !== 'GUEST') return statefulFail(route, 400, 'ATTENDEE_NOT_MEMBER', 'تسجيل حضور كعضو يتطلب عضوية نشطة في المجلس');
          status = record.status;
          return statefulOk(route, []);
        } },
      ]);
      await page.goto(meetingPath);
      const classification = page.getByRole('group', { name: `صنف المشاركة: ${guest.fullNameAr}` });
      const statuses = page.getByRole('group', { name: `حضور ${guest.fullNameAr}` });
      await statuses.getByRole('button', { name: 'متأخر' }).click();
      await classification.locator('..').screenshot({ path: testInfo.outputPath('attendance-guest.png'), animations: 'disabled' });
      const guestPressed = await classification.getByRole('button', { name: 'ضيف' }).getAttribute('aria-pressed');
      await page.getByRole('button', { name: 'حفظ الحضور' }).click();
      await expect.poll(() => saved, { timeout: 4000 }).toEqual([{ records: [{ personId: guest.id, status: 'LATE', attendeeKind: 'GUEST' }] }]);
      expect(guestPressed).toBe('true');
      await expect(page.getByText('حُفظ الحضور')).toBeVisible();
    });
  });
}
