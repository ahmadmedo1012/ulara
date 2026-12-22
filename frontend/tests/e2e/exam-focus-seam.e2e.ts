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

for (const theme of ['light', 'dark'] as const) {
  test(`641×244 ${theme}: failure arriving between answer focus and paint gives placement to the warning seam`, async ({ page }, info) => {
    const template = MY_EXAMS[0]!.id;
    await page.setViewportSize({ width: 641, height: 244 });
    await page.addInitScript(json => localStorage.setItem('ulara-theme', json), themeStorageJson(theme));
    let releaseSave!: () => void;
    const pendingSave = new Promise<void>(resolve => { releaseSave = resolve; });
    let sawSave!: () => void;
    const saveStarted = new Promise<void>(resolve => { sawSave = resolve; });
    await installStatefulApi(page, [{
      method: 'POST', pattern: `**/api/v1/exams/templates/${template}/start`,
      fulfill: ({ route }) => statefulOk(route, {
        attemptId: 'late-warning-seam', durationMin: 15,
        expiresAt: new Date(Date.parse(FIXED_NOW_ISO) + 900_000).toISOString(),
        title: 'اختبار قصير وعنوان طويل في نمط الهاتف',
        questions: Array.from({ length: 8 }, (_, i) => ({ id: `q${i + 1}`,
          type: i === 7 ? 'MCQ' : 'SHORT', prompt: `نص السؤال ${i + 1} المقروء`,
          choices: i === 7 ? ['الاختيار الأول', 'الاختيار الثاني'] : null, points: 5 })),
      }),
    }, {
      method: 'POST', pattern: '**/api/v1/exams/attempts/late-warning-seam/answer',
      fulfill: async ({ route }) => {
        sawSave();
        await pendingSave;
        return route.fulfill({ status: 500, json: { message: 'fixture save failure' } });
      },
    }]);
    try {
      await page.goto(`/student/online-exams/${template}`);
      await page.getByRole('button', { name: 'بدء الاختبار' }).click();
      const map = page.getByRole('navigation', { name: 'خريطة الأسئلة' });
      const q1 = page.locator('#exam-q-q1 textarea');
      await q1.fill('مسودة لم تُحفظ بعد');
      await q1.blur();
      await saveStarted;
      await map.getByRole('button', { name: /السؤال 1 من 8/ }).press('End');
      const target = page.locator('#exam-q-q8');
      const answer = target.getByRole('radio').first();
      const paper = page.locator('.content');
      await expect(target).toBeFocused();
      await expect.poll(() => paper.evaluate(async el => {
        const initial = el.scrollTop;
        for (let i = 0; i < 8; i++) await new Promise<void>(resolve => requestAnimationFrame(() => resolve()));
        return el.scrollTop === initial;
      })).toBe(true);
      const rail = page.locator('.oex-bar');
      await expect(page.locator('.oex-save-warn')).toHaveCount(0);
      await paper.evaluate(el => {
        // Hold application rAF callbacks, not paint, network, React or
        // the native Tab. This makes the real response ordering exact.
        const raf = window.requestAnimationFrame.bind(window);
        const cancel = window.cancelAnimationFrame.bind(window);
        const pending = new Map<number, FrameRequestCallback>();
        let seq = 0;
        window.requestAnimationFrame = callback => { pending.set(--seq, callback); return seq; };
        window.cancelAnimationFrame = id => { if (id < 0) pending.delete(id); else cancel(id); };
        const original = el.scrollBy.bind(el);
        const writes: object[] = [];
        el.scrollBy = ((x?: number | ScrollToOptions, y?: number) => {
          writes.push({ delta: typeof x === 'number' ? y : x?.top,
            warning: !!el.querySelector('.oex-save-warn'),
            compactChoice: !!el.querySelector('[data-oex-compact-choice]') });
          el.setAttribute('data-test-focus-writes', JSON.stringify(writes));
          if (typeof x === 'number') original(x, y ?? 0);
          else original(x);
        }) as Element['scrollBy'];
        el.addEventListener('test-release-focus-frames', () => {
          window.requestAnimationFrame = raf;
          window.cancelAnimationFrame = cancel;
          const resumed = new Map<number, number>();
          for (const [id, callback] of pending) resumed.set(id, raf(callback));
          window.cancelAnimationFrame = id => cancel(resumed.get(id) ?? id);
        }, { once: true });
      });
      await page.keyboard.press('Tab');
      await expect(answer).toBeFocused();
      await expect(page.locator('.oex-save-warn')).toHaveCount(0);
      await expect(paper).not.toHaveAttribute('data-test-focus-writes');
      releaseSave();
      await expect(page.locator('.oex-save-warn')).toHaveCount(1);
      await expect.poll(() => rail.evaluate(el => getComputedStyle(el).getPropertyValue('--oex-focus-seam').trim())).toBe('1');
      await expect(paper).not.toHaveAttribute('data-test-focus-writes');
      await paper.dispatchEvent('test-release-focus-frames');
      const row = target.locator('.oex-choice').first();
      await expect(row).toHaveAttribute('data-oex-compact-choice', '');
      const geometry = () => row.evaluate(el => {
        const r = el.getBoundingClientRect();
        const style = getComputedStyle(el);
        const gutter = parseFloat(style.outlineWidth) + parseFloat(style.outlineOffset);
        const top = document.querySelector('.oex-bar')!.getBoundingClientRect().bottom;
        const bottom = document.querySelector('.oex-submit-bar')!.getBoundingClientRect().top;
        return { row: [r.top, r.bottom], top, bottom, gutter, inBand: r.height >= 44 && gutter === 4 && r.top - gutter >= top - .5 && r.bottom + gutter <= bottom + .5 };
      });
      await expect.poll(async () => (await geometry()).inBand).toBe(true);
      await paper.evaluate(async () => {
        for (let i = 0; i < 10; i++) await new Promise<void>(resolve => requestAnimationFrame(() => resolve()));
      });
      const writes = JSON.parse(await paper.getAttribute('data-test-focus-writes') || '[]');
      expect(writes).toEqual([{ delta: expect.any(Number), warning: true, compactChoice: true }]);
      await expect(answer).toBeFocused();
      await expect(map.getByRole('button', { name: /السؤال 8 من 8/ })).toHaveAttribute('aria-current', 'true');
      await page.getByRole('button', { name: 'تسليم الاختبار' }).click({ trial: true });
      await info.attach('late-warning-placement', { body: JSON.stringify({ writes, geometry: await geometry() }), contentType: 'application/json' });
      await page.screenshot({ path: info.outputPath(`late-warning-${theme}.png`), animations: 'disabled' });
    } finally {
      releaseSave();
    }
  });
}
