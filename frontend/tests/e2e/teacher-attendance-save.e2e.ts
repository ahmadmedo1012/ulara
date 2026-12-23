import type { Page } from '@playwright/test';
import { test, expect } from './fixtures/e2e';
import { OFFERING_ID, OFFERING_STUDENTS, TEACHER_OFFERINGS } from './fixtures/api-fixtures';
import { installStatefulApi, statefulFail, statefulOk } from './fixtures/mock-transport';

const dayA = '2026-03-10';
const dayB = '2026-03-11';
const STUDENT = OFFERING_STUDENTS[0]!;
const otherOffering = TEACHER_OFFERINGS[1]!.id;

test.use({ e2eRole: 'TEACHER', themeSeed: 'light', viewport: { width: 1280, height: 900 } });

async function attendanceFixture(page: Page, outcomes: Array<200 | 503>) {
  const posts: Array<{ path: string; body: unknown }> = [];
  const gates = outcomes.map(() => {
    let release = () => {};
    const wait = new Promise<void>((resolve) => { release = resolve; });
    return { wait, release };
  });
  await installStatefulApi(page, [{
    method: 'POST',
    pattern: '**/api/v1/teacher/offerings/*/attendance',
    fulfill: async ({ route, url }) => {
      const index = posts.length;
      posts.push({ path: url.pathname, body: route.request().postDataJSON() });
      await gates[index]?.wait;
      if (outcomes[index] === 200) {
        await statefulOk(route, { sessionId: `att_synthetic_${index}`, count: OFFERING_STUDENTS.length });
      } else {
        await statefulFail(route, 503, 'SERVICE_UNAVAILABLE', 'تعذَّر حفظ سجلّ الحضور.');
      }
    },
  }]);
  await page.goto('/teacher/attendance');
  const firstRow = page.getByRole('group', { name: `حضور ${STUDENT.name}` });
  return {
    posts,
    release: (index: number) => gates[index]!.release(),
    releaseAll: () => gates.forEach(({ release }) => release()),
    date: page.getByLabel('تاريخ الجلسة', { exact: true }),
    topic: page.getByRole('textbox', { name: 'الموضوع (اختياريّ)', exact: true }),
    picker: page.getByRole('combobox', { name: 'المقرّر', exact: true }),
    present: firstRow.getByRole('button', { name: 'حاضر', exact: true }),
    absent: firstRow.getByRole('button', { name: 'غائب', exact: true }),
    late: firstRow.getByRole('button', { name: 'متأخّر', exact: true }),
    save: page.getByRole('button', { name: 'حفظ السجلّ', exact: true }),
    pending: page.getByRole('button', { name: 'جارٍ الحفظ…', exact: true }),
    success: page.getByRole('status').filter({ hasText: 'تمّ حفظ سجلّ الحضور لهذا التاريخ.' }),
    error: page.getByRole('alert').filter({ hasText: 'تعذَّر حفظ سجلّ الحضور' }),
  };
}

function expectedPost(date: string, status: 'LATE' | 'ABSENT', topic?: string) {
  return {
    path: `/api/v1/teacher/offerings/${OFFERING_ID}/attendance`,
    body: {
      date: `${date}T00:00:00.000Z`,
      ...(topic ? { topic } : {}),
      records: OFFERING_STUDENTS.map(({ studentId }, index) => ({ studentId, status: index === 0 ? status : 'PRESENT' })),
    },
  };
}

test('the confirmation matches the saved date and offering, not the next editable roll call', async ({ page }) => {
  const f = await attendanceFixture(page, [200, 200]);
  try {
    await f.date.fill(dayA);
    await f.absent.click();
    await f.save.click();
    await expect.poll(() => f.posts).toEqual([expectedPost(dayA, 'ABSENT')]);
    await expect(f.pending).toBeDisabled();
    await f.date.fill(dayB);
    await expect(f.present).toHaveAttribute('aria-pressed', 'true');
    await f.late.click();
    await expect(f.success).toHaveCount(0);
    f.release(0);
    await expect(f.save).toBeEnabled();
    await expect(f.date).toHaveValue(dayB);
    await expect(f.late).toHaveAttribute('aria-pressed', 'true');
    await expect(f.success).toHaveCount(0);
    expect(f.posts).toEqual([expectedPost(dayA, 'ABSENT')]);

    await f.save.click();
    await expect.poll(() => f.posts).toEqual([expectedPost(dayA, 'ABSENT'), expectedPost(dayB, 'LATE')]);
    f.release(1);
    await expect(f.success).toBeVisible();
    // The second fixture offering deliberately has the same roster and marks.
    await f.picker.selectOption(otherOffering);
    await expect(f.present).toHaveAttribute('aria-pressed', 'true');
    await f.late.click();
    await expect(f.date).toHaveValue(dayB);
    await expect(f.late).toHaveAttribute('aria-pressed', 'true');
    await expect(f.success).toHaveCount(0);
    expect(f.posts).toHaveLength(2);
  } finally {
    f.releaseAll();
  }
});

test('in-flight edits stay unsent until a deliberate successful retry', async ({ page }) => {
  const f = await attendanceFixture(page, [200, 503, 200]);
  const newTopic = 'موضوع جلسة محدّث';
  const nextPost = expectedPost(dayA, 'LATE', newTopic);
  try {
    await f.date.fill(dayA);
    await f.absent.click();
    await f.save.click();
    await expect.poll(() => f.posts).toEqual([expectedPost(dayA, 'ABSENT')]);
    await expect(f.pending).toBeDisabled();
    await f.late.click();
    await expect(f.date).toHaveValue(dayA);
    f.release(0);
    await expect(f.save).toBeEnabled();
    await expect(f.success).toHaveCount(0);
    await expect(f.late).toHaveAttribute('aria-pressed', 'true');
    await f.topic.fill(newTopic);

    await f.save.click();
    await expect.poll(() => f.posts).toEqual([expectedPost(dayA, 'ABSENT'), nextPost]);
    f.release(1);
    await expect(f.error).toBeVisible();
    await expect(f.success).toHaveCount(0);
    await expect(f.topic).toHaveValue(newTopic);
    await expect(f.late).toHaveAttribute('aria-pressed', 'true');
    await f.save.click();
    await expect.poll(() => f.posts).toEqual([expectedPost(dayA, 'ABSENT'), nextPost, nextPost]);
    f.release(2);
    await expect(f.error).toHaveCount(0);
    await expect(f.success).toBeVisible();
    await f.topic.fill('تعديل موضوع لم يُحفظ');
    await expect(f.success).toHaveCount(0);
    expect(f.posts).toHaveLength(3);
  } finally {
    f.releaseAll();
  }
});
