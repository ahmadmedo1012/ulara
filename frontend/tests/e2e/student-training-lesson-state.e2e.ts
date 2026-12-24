import { test, expect } from './fixtures/e2e';
import { installStatefulApi, statefulFail, statefulOk } from './fixtures/mock-transport';

test.use({ e2eRole: 'STUDENT' });

const trackPath = '/training/lesson-state';
const lessonA = { id: 'lesson-a', order: 1, title: 'درس التخطيط', quizQuestion: 'ما أداة تنظيم الأسبوع؟', answer: 'الجدول' };
const lessonB = { id: 'lesson-b', order: 2, title: 'درس المراجعة', quizQuestion: 'ما أداة استرجاع المفاهيم؟', answer: 'البطاقات' };
const badgeA = 'شارة التخطيط';
const badgeB = 'شارة المراجعة';

for (const width of [390, 1440]) {
  for (const outcome of ['success', 'failure'] as const) {
    test(`training completion stays pending only on its own lesson after returning at ${width}px (${outcome})`, async ({ page }) => {
      await page.setViewportSize({ width, height: width === 390 ? 844 : 900 });
      const completed = new Set<string>();
      const posts: Array<{ id: string; body: unknown }> = [];
      let releaseA!: () => void;
      const holdA = new Promise<void>((resolve) => { releaseA = resolve; });
      await installStatefulApi(page, [
        {
          method: 'GET', pattern: '**/api/v1/training/tracks/lesson-state',
          fulfill: ({ route }) => statefulOk(route, {
            id: 'track-lesson-state', slug: 'lesson-state', title: 'مسار الدراسة', summary: 'مهارات الدراسة',
            category: 'STUDY_SKILLS', level: 'BEGINNER', estMinutes: 20, pointsAward: 30, enrolled: true,
            isCompleted: completed.size === 2,
            lessons: [lessonA, lessonB].map(({ id, order, title, quizQuestion }) => ({
              id, order, title, quizQuestion, estMinutes: 10, pointsAward: 5, contentMarkdown: 'محتوى الدرس التجريبي.',
              isCompleted: completed.has(id),
            })),
          }),
        },
        {
          method: 'POST', pattern: '**/api/v1/training/lessons/*/complete',
          fulfill: async ({ route, url }) => {
            const id = url.pathname.split('/').at(-2)!;
            posts.push({ id, body: route.request().postDataJSON() });
            if (id === lessonA.id && posts.length === 1) {
              await holdA;
              if (outcome === 'failure') {
                await statefulFail(route, 503, 'SERVICE_UNAVAILABLE', 'تعذّر احتساب الدرس التجريبي.');
                return;
              }
            }
            completed.add(id);
            await statefulOk(route, {
              newlyCompleted: true, pointsAwarded: 5, totalPoints: 5 * completed.size,
              level: { level: 1, tier: 'BRONZE', toNext: 10, pctIntoLevel: 30 },
              newBadges: [{ slug: id, title: id === lessonA.id ? badgeA : badgeB, iconEmoji: '📚' }],
            });
          },
        },
      ]);

      const inputA = page.getByRole('textbox', { name: lessonA.quizQuestion });
      const inputB = page.getByRole('textbox', { name: lessonB.quizQuestion });
      const submit = page.getByRole('button', { name: 'أكملت · احتساب الدرس', exact: true });
      const sending = page.getByRole('button', { name: 'جارٍ الإرسال…', exact: true });
      const done = page.getByRole('button', { name: 'تم الإكمال', exact: true });
      const next = page.getByRole('button', { name: 'الدرس التالي', exact: true });
      const requestA = { id: lessonA.id, body: { quizAnswer: lessonA.answer } };

      try {
        await page.goto(`${trackPath}/lesson/${lessonA.id}`);
        await expect(inputA).toBeVisible();
        await inputA.fill(lessonA.answer);
        await submit.click();
        await expect.poll(() => posts).toEqual([requestA]);
        await expect(sending).toBeDisabled();

        await next.click();
        await expect(inputB).toHaveValue('');
        await expect(submit).toBeEnabled();
        await expect(sending).toBeHidden();

        await page.goBack();
        await expect(page.getByRole('heading', { name: lessonA.title })).toBeVisible();
        await expect.soft(sending).toBeDisabled({ timeout: 2000 });
        await expect.soft(submit).toBeHidden({ timeout: 2000 });
        expect(posts).toEqual([requestA]);

        const responseA = page.waitForResponse((response) => response.request().method() === 'POST' && response.url().endsWith(`/lessons/${lessonA.id}/complete`));
        releaseA();
        expect((await responseA).status()).toBe(outcome === 'success' ? 200 : 503);
        if (outcome === 'failure') {
          await expect(submit).toBeEnabled();
          await expect(sending).toBeHidden();
          await inputA.fill(lessonA.answer);
          await submit.click();
          await expect(page.getByText(badgeA, { exact: true })).toBeVisible();
        }
        await expect(done).toBeDisabled();

        await next.click();
        await expect(inputB).toHaveValue('');
        await expect(page.getByText(badgeA, { exact: true })).toBeHidden();
        if (outcome === 'success') {
          await inputB.fill(lessonB.answer);
          await submit.click();
          await expect(page.getByText(badgeB, { exact: true })).toBeVisible();
          expect(posts).toEqual([requestA, { id: lessonB.id, body: { quizAnswer: lessonB.answer } }]);
        } else {
          expect(posts).toEqual([requestA, requestA]);
        }
      } finally {
        releaseA();
      }
    });
  }
}
