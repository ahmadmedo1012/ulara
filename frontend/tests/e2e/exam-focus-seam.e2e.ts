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
    if (!failure) await expect(page.locator('#exam-q-q8 .sg-flag')).toHaveAttribute('data-tone', 'positive');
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

for (const spec of [
  { type: 'TRUE_FALSE', label: 'نعم', wrapped: false, failure: true },
  { type: 'MCQ', label: 'الاختيار الأول', wrapped: false, failure: true },
  { type: 'MCQ', label: ('هذا وصف طويل مقصود حتى يلتف نص الاختيار إلى عدة أسطر من غير اختصار أو حجب. ').repeat(4).trim(), wrapped: true, failure: true },
  { type: 'MCQ', label: 'اختيار في المحاولة السليمة', wrapped: false, failure: false },
] as const) {
const { type, label, wrapped, failure } = spec;
test(`641×244: native ${type} choice, ${wrapped ? 'wrapped' : 'one line'}, ${failure ? 'warning' : 'healthy'}`, async ({ page }, info) => {
  await page.setViewportSize({ width: 641, height: 244 });
  const template = MY_EXAMS[0]!.id;
  await installStatefulApi(page, [{
    method: 'POST', pattern: `**/api/v1/exams/templates/${template}/start`,
    fulfill: ({ route }) => statefulOk(route, {
      attemptId: 'choice-seam', durationMin: 15,
      expiresAt: new Date(Date.parse(FIXED_NOW_ISO) + 900_000).toISOString(),
      title: 'اختبار قصير وعنوان طويل في نمط الهاتف',
      questions: [
        { id: 'q1', type: 'SHORT', prompt: 'السؤال الأول', choices: null, points: 5 },
        { id: 'q2', type, prompt: 'اختيار الإجابة', choices: [label, 'لا'], points: 5 },
      ],
    }),
  }, {
    method: 'POST', pattern: '**/api/v1/exams/attempts/choice-seam/answer',
    fulfill: ({ route }) => !failure || (route.request().postDataJSON() as { questionId?: string } | null)?.questionId === 'q2'
      ? statefulOk(route, { ok: true })
      : route.fulfill({ status: 500, json: { message: 'fixture save failure' } }),
  }]);
  await page.goto(`/student/online-exams/${template}`);
  await page.getByRole('button', { name: 'بدء الاختبار' }).click();
  const map = page.getByRole('navigation', { name: 'خريطة الأسئلة' });
  await map.getByRole('button', { name: /السؤال 1 من 2/ }).press('Home');
  await page.keyboard.press('Tab');
  await expect(page.locator('#exam-q-q1 textarea')).toBeFocused();
  await page.keyboard.insertText('إجابة لم تُحفظ');
  await page.keyboard.press('Tab');
  await expect(page.locator('.oex-save-warn')).toHaveCount(failure ? 1 : 0);
  const choice = page.locator('#exam-q-q2 input[type=radio]').first();
  await expect(choice).toBeFocused();
  const rowLabel = page.locator('#exam-q-q2 .oex-choice').first();
  await expect(rowLabel.locator('.oex-choice-text')).toHaveText(label);
  if (failure && !wrapped) {
    await expect(rowLabel).toHaveAttribute('data-oex-compact-choice', '');
    await expect.poll(() => choice.evaluate(el => {
    const row = el.closest('label')!;
    const r = row.getBoundingClientRect();
    const style = getComputedStyle(row);
    const gutter = parseFloat(style.outlineWidth) + parseFloat(style.outlineOffset);
    const railEnd = document.querySelector('.oex-bar')!.getBoundingClientRect().bottom;
    const submitStart = document.querySelector('.oex-submit-bar')!.getBoundingClientRect().top;
    return (r.height >= 44 && gutter === 4 && r.top - gutter >= railEnd - .5
      && r.bottom + gutter <= submitStart + .5 && row.contains(document.elementFromPoint(r.left + 15, r.top + r.height / 2)))
      || { r: [r.top, r.height, r.bottom], gutter, top: railEnd, bottom: submitStart, scroll: el.closest('.content')?.scrollTop, padding: style.paddingBlock };
    })).toBe(true);
  } else {
    await expect(rowLabel).not.toHaveAttribute('data-oex-compact-choice', '');
    if (wrapped) await expect.poll(() => rowLabel.evaluate(el => {
      const text = el.querySelector('.oex-choice-text')!;
      const range = document.createRange();
      range.selectNodeContents(text);
      return new Set(Array.from(range.getClientRects(), line => Math.round(line.top))).size > 1 && text.scrollHeight <= text.clientHeight + 1;
    })).toBe(true);
  }
  await page.screenshot({ path: info.outputPath(`exam-focus-641x244-${type}-${wrapped ? 'wrapped' : 'one-line'}-${failure ? 'warn' : 'healthy'}.png`), animations: 'disabled' });
  await page.keyboard.press('Space');
  await expect(choice).toBeChecked();
  if (wrapped) {
    await expect(choice).toBeEnabled();
    // The save may temporarily disable the native radio; re-enter its
    // native focus seat before checking the reading behavior.
    if (!await choice.evaluate(el => el === document.activeElement)) await choice.focus();
    const lineGeometry = () => rowLabel.locator('.oex-choice-text').evaluate(el => {
      const r = document.createRange();
      r.selectNodeContents(el);
      const lines = [...new Map(Array.from(r.getClientRects(), rect => [Math.round(rect.top), rect])).values()].sort((a, b) => a.top - b.top);
      const top = document.querySelector('.oex-bar')!.getBoundingClientRect().bottom;
      const end = document.querySelector('.oex-submit-bar')!.getBoundingClientRect().top;
      return { num: lines.length, visible: lines.flatMap((line, index) => line.top >= top - .5 && line.bottom <= end + .5 ? [index] : []) };
    });
    const seen = new Set<number>();
    const paper = page.locator('.content');
    await page.mouse.move(480, 155);
    for (let i = 0; i < 12; i++) {
      const lines = await lineGeometry();
      for (const n of lines.visible) seen.add(n);
      if (seen.size === lines.num && lines.visible.includes(lines.num - 1)) break;
      const before = await paper.evaluate(el => el.scrollTop);
      await page.mouse.wheel(0, 17);
      await expect.poll(() => paper.evaluate(el => el.scrollTop)).toBeGreaterThan(before);
    }
    const last = await lineGeometry();
    expect([...seen].sort((a, b) => a - b)).toEqual(Array.from({ length: last.num }, (_, i) => i));
    expect(last.visible).toContain(last.num - 1);
    await expect(choice).toBeFocused();
    await expect(choice).toBeChecked();
    await page.getByRole('button', { name: 'تسليم الاختبار' }).click({ trial: true });
    await page.screenshot({ path: info.outputPath('exam-focus-641x244-wrapped-last-line.png'), animations: 'disabled' });
  }
});
}
