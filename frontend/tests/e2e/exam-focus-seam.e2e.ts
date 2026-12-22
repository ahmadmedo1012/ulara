import { expect, test } from './fixtures/e2e';
import { FIXED_NOW_ISO, MY_EXAMS } from './fixtures/api-fixtures';
import { installStatefulApi, statefulOk, themeStorageJson } from './fixtures/mock-transport';

test.use({ e2eRole: 'STUDENT', hasTouch: true, reducedMotion: 'reduce' });

const profiles = [
  { width: 641, height: 244, failure: true, touch: false, theme: 'light' },
  { width: 641, height: 244, failure: true, touch: true, theme: 'dark' },
  { width: 740, height: 244, failure: true, touch: false, theme: 'dark' },
  { width: 740, height: 244, failure: true, touch: true, theme: 'light' },
  { width: 641, height: 244, failure: false, touch: false, theme: 'light' },
  { width: 740, height: 320, failure: true, touch: false, theme: 'dark' },
  { width: 390, height: 844, failure: true, touch: true, theme: 'light' },
] as const;

for (const { width, height, failure, touch, theme } of profiles) {
  test(`${width}×${height} ${theme} ${touch ? 'touch' : 'keyboard'} ${failure ? 'warn' : 'healthy'}: focused answer clears exam chrome`, async ({ page }, info) => {
    const template = MY_EXAMS[0]!.id;
    await page.setViewportSize({ width, height });
    await page.emulateMedia({ colorScheme: theme });
    await page.addInitScript(json => localStorage.setItem('ulara-theme', json), themeStorageJson(theme));
    await installStatefulApi(page, [{
      method: 'POST', pattern: `**/api/v1/exams/templates/${template}/start`,
      fulfill: ({ route }) => statefulOk(route, {
        attemptId: 'exam-focus-seam', title: 'اختبار قصير وعنوان طويل في نمط الهاتف', durationMin: 15,
        expiresAt: new Date(Date.parse(FIXED_NOW_ISO) + 900_000).toISOString(),
        questions: Array.from({ length: 8 }, (_, i) => ({ id: `q${i + 1}`, type: 'SHORT', prompt: `السؤال ${i + 1}`, choices: null, points: 5 })),
      }),
    }, {
      method: 'POST', pattern: '**/api/v1/exams/attempts/exam-focus-seam/answer',
      fulfill: ({ route }) => failure
        ? route.fulfill({ status: 500, json: { message: 'fixture save failure' } })
        : statefulOk(route, { ok: true }),
    }]);
    await page.goto(`/student/online-exams/${template}`);
    await page.getByRole('button', { name: 'بدء الاختبار' }).click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
    const map = page.getByRole('navigation', { name: 'خريطة الأسئلة' });
    const rail = page.locator('.oex-bar');
    const answer = page.locator('#exam-q-q8 textarea');
    await map.getByRole('button', { name: /السؤال 1 من 8/ }).press('End');
    await expect(page.locator('#exam-q-q8')).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(answer).toBeFocused();
    await page.keyboard.insertText('الإجابة المحلية');
    await page.keyboard.press('Tab');
    await expect(page.locator('.oex-save-warn')).toHaveCount(failure ? 1 : 0);
    const isSeam = failure && width >= 641 && height <= 260;
    await expect.poll(() => rail.evaluate(el => getComputedStyle(el).getPropertyValue('--oex-focus-seam').trim())).toBe(isSeam ? '1' : '');
    if (touch) await answer.tap();
    else await page.keyboard.press('Shift+Tab');
    await expect(answer).toBeFocused();
    await expect(answer).toHaveValue('الإجابة المحلية');
    await expect(page.getByRole('timer')).toHaveCount(1);
    if (isSeam) {
      await expect.poll(() => answer.evaluate(el => {
        const field = el.getBoundingClientRect();
        const railEnd = document.querySelector('.oex-bar')!.getBoundingClientRect().bottom;
        const submitStart = document.querySelector('.oex-submit-bar')!.getBoundingClientRect().top;
        const style = getComputedStyle(el);
        const gutter = parseFloat(style.outlineWidth) + parseFloat(style.outlineOffset);
        const left = field.left + 5;
        const right = field.right - 5;
        const result = style.outlineStyle !== 'none' && gutter === 4 && field.height >= 44
          && field.top - gutter >= railEnd - .5 && field.bottom + gutter <= submitStart + .5
          && [left, right].every(x => [field.top + 3, field.bottom - 3].every(y => el === document.elementFromPoint(x, y)));
        const paper = el.closest('.content')!;
        return result || { field: [field.top, field.bottom], railEnd, submitStart, gutter, scroll: [paper.scrollTop, paper.scrollHeight - paper.clientHeight], outlineStyle: style.outlineStyle };
      })).toBe(true);
    }
    await page.screenshot({ path: info.outputPath(`exam-focus-${width}x${height}-${theme}-${touch ? 'touch' : 'keyboard'}.png`), animations: 'disabled' });
  });
}
