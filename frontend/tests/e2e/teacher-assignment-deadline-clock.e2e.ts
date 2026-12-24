import { test, expect } from './fixtures/e2e';
import { PENDING_SUBMISSIONS, TEACHER_ASSIGNMENTS } from './fixtures/api-fixtures';
import { installStatefulApi, statefulOk } from './fixtures/mock-transport';

const NOW = '2026-03-18T21:50:00.000Z'; // 23:50 on March 18 in Tripoli, with the browser in UTC.
const deadlines = [
  { title: 'واجب انتهى قبل قليل', dueAt: '2026-03-18T21:40:00.000Z', ledger: 'انتهى اليوم', queue: 'استحقّ اليوم', tone: 'danger', edge: 'overdue' },
  { title: 'واجب آخر اليوم', dueAt: '2026-03-18T21:55:00.000Z', ledger: 'اليوم', queue: 'يستحقّ اليوم', tone: 'warning', edge: 'soon' },
  { title: 'واجب بعد منتصف الليل', dueAt: '2026-03-18T22:10:00.000Z', ledger: 'غداً', queue: 'يستحقّ غداً', tone: 'warning', edge: 'soon' },
] as const;

test.use({ e2eRole: 'TEACHER' });

for (const width of [390, 1440]) {
  test(`assignment ledger and grading queue agree about Tripoli deadlines at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: width === 390 ? 844 : 900 });
    await page.clock.setFixedTime(NOW);
    const assignment = TEACHER_ASSIGNMENTS[0]!;
    const submission = PENDING_SUBMISSIONS[0]!;
    await installStatefulApi(page, [
      {
        method: 'GET', pattern: '**/api/v1/teacher/me/assignments',
        fulfill: ({ route }) => statefulOk(route, deadlines.map(({ title, dueAt }, i) => ({
          ...assignment, id: `assignment-due-${i}`, title, dueAt,
        }))),
      },
      {
        method: 'GET', pattern: '**/api/v1/teacher/me/pending-submissions',
        fulfill: ({ route }) => statefulOk(route, deadlines.map(({ title, dueAt }, i) => ({
          ...submission, id: `submission-due-${i}`, assignment: { ...submission.assignment, title, dueAt },
        }))),
      },
    ]);
    await page.goto('/teacher/assignments');
    const ledger = page.getByRole('table', { name: 'جميع الواجبات', exact: true });
    const groups = page.locator('.queue-group');
    await expect(ledger.locator('tbody tr')).toHaveCount(deadlines.length);
    await expect(groups).toHaveCount(deadlines.length);
    for (const deadline of deadlines) {
      const ledgerRow = ledger.locator('tbody tr').filter({ hasText: deadline.title });
      const dueFlag = ledgerRow.locator('.sg-flag');
      const ratio = ledgerRow.locator('td[data-label="نسبة التسليم"] .badge');
      const group = groups.filter({ hasText: deadline.title });
      await expect.soft(dueFlag).toHaveText(deadline.ledger, { timeout: 1500 });
      await expect.soft(dueFlag).toHaveAttribute('data-tone', deadline.tone, { timeout: 1500 });
      await expect.soft(group.locator('.queue-group-sub')).toContainText(deadline.queue, { timeout: 1500 });
      await expect.soft(group).toHaveAttribute('data-due', deadline.edge, { timeout: 1500 });
      if (deadline.ledger === 'غداً') {
        await expect.soft(ratio).not.toHaveClass(/\bred\b/, { timeout: 1500 });
      } else {
        await expect.soft(ratio).toHaveClass(/\bred\b/, { timeout: 1500 });
      }
    }
  });
}
