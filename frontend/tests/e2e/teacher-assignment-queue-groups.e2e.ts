import { test, expect } from './fixtures/e2e';
import { PENDING_SUBMISSIONS, TEACHER_ASSIGNMENTS } from './fixtures/api-fixtures';
import { installStatefulApi, statefulOk } from './fixtures/mock-transport';

test.use({ e2eRole: 'TEACHER' });

test('same-title assignments keep their own due dates and grade ceilings', async ({ page }) => {
  const overdue = '2026-03-12T10:00:00.000Z';
  const future = '2026-03-26T10:00:00.000Z';
  const first = PENDING_SUBMISSIONS[0]!;
  const second = PENDING_SUBMISSIONS[1]!;
  const ledger = TEACHER_ASSIGNMENTS[0]!;
  const attempts: string[] = [];
  // One pair differs only in date, another only in ceiling; the two A rows still belong together.
  const pending = [
    { ...first, assignment: { ...first.assignment, dueAt: overdue, maxScore: 20 } },
    { ...second, assignment: { ...second.assignment, dueAt: overdue, maxScore: 20 } },
    { ...first, id: 'sub_synthetic_other_date', assignment: { ...first.assignment, dueAt: future, maxScore: 20 } },
    { ...second, id: 'sub_synthetic_other_ceiling', assignment: { ...second.assignment, dueAt: future, maxScore: 40 } },
  ];
  await installStatefulApi(page, [
    {
      method: 'GET', pattern: '**/api/v1/teacher/me/assignments',
      // Intentionally not in queue order. The queue's due label must come from its own row.
      fulfill: async ({ route }) => statefulOk(route, [
        { ...ledger, id: 'asg_synthetic_other_ceiling', dueAt: future, maxScore: 40 },
        { ...ledger, id: 'asg_synthetic_other_date', dueAt: future, maxScore: 20 },
        { ...ledger, dueAt: overdue, maxScore: 20 },
      ]),
    },
    {
      method: 'GET', pattern: '**/api/v1/teacher/me/pending-submissions',
      fulfill: async ({ route }) => statefulOk(route, pending),
    },
    {
      method: 'POST', pattern: '**/api/v1/submissions/*/grade',
      fulfill: async ({ route, url }) => { attempts.push(url.pathname); await route.abort(); },
    },
  ]);
  await page.goto('/teacher/assignments');
  const groups = page.locator('.queue-group');
  await expect(groups).toHaveCount(3);
  await expect(groups.nth(0).getByRole('button', { name: 'تصحيح', exact: true })).toHaveCount(2);
  await expect(groups.nth(0)).toHaveAttribute('data-due', 'overdue');
  await expect(groups.nth(1)).not.toHaveAttribute('data-due', 'overdue');
  await expect(groups.nth(2)).not.toHaveAttribute('data-due', 'overdue');
  await expect(groups.nth(0).locator('.queue-group-head')).toContainText('20');
  await expect(groups.nth(1).locator('.queue-group-head')).toContainText('20');
  await expect(groups.nth(2).locator('.queue-group-head')).toContainText('40');
  await groups.nth(2).getByRole('button', { name: 'تصحيح', exact: true }).click();
  await expect(page.getByRole('dialog').getByRole('spinbutton')).toHaveAttribute('max', '40');
  expect(attempts).toEqual([]);
});
