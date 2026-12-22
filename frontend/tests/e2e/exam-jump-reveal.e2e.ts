import { expect, test } from './fixtures/e2e';
import { FIXED_NOW_ISO, MY_EXAMS } from './fixtures/api-fixtures';
import { installStatefulApi, statefulOk, themeStorageJson } from './fixtures/mock-transport';

test.use({ e2eRole: 'STUDENT', hasTouch: true });

for (const scenario of [
  { width: 641, height: 244, failed: true, touch: false, reduced: true, theme: 'light' },
  { width: 740, height: 244, failed: false, touch: false, reduced: false, theme: 'dark' },
  { width: 641, height: 244, failed: true, touch: true, reduced: false, theme: 'dark' },
  { width: 740, height: 244, failed: true, touch: true, reduced: true, theme: 'light' },
] as const) {
  const { width, height, failed, touch, reduced, theme } = scenario;
  test(`${width}×${height} ${theme} ${touch ? 'touch' : 'RTL keyboard'} ${reduced ? 'reduced' : 'smooth'}: reveal first, middle and last prompt then reach answer`, async ({ page, context, browserName }, info) => {
    test.skip(touch && browserName !== 'chromium', 'Trusted touch gesture uses Chrome DevTools Protocol.');
    const template = MY_EXAMS[0]!.id;
    await page.setViewportSize({ width, height });
    await page.emulateMedia({ reducedMotion: reduced ? 'reduce' : 'no-preference' });
    await page.addInitScript(json => localStorage.setItem('ulara-theme', json), themeStorageJson(theme));
    await installStatefulApi(page, [{
      method: 'POST', pattern: `**/api/v1/exams/templates/${template}/start`,
      fulfill: ({ route }) => statefulOk(route, {
        attemptId: 'jump-reveal', title: 'اختبار قصير وعنوان طويل في نمط الهاتف', durationMin: 15,
        expiresAt: new Date(Date.parse(FIXED_NOW_ISO) + 900_000).toISOString(),
        questions: Array.from({ length: 8 }, (_, i) => ({ id: `q${i + 1}`, type: 'SHORT', prompt: `نص السؤال ${i + 1} المقروء`, choices: null, points: 5 })),
      }),
    }, {
      method: 'POST', pattern: '**/api/v1/exams/attempts/jump-reveal/answer',
      fulfill: ({ route }) => failed
        ? route.fulfill({ status: 500, json: { message: 'fixture save failure' } })
        : statefulOk(route, { ok: true }),
    }]);
    await page.goto(`/student/online-exams/${template}`);
    await page.getByRole('button', { name: 'بدء الاختبار' }).click();
    if (failed) {
      const q1 = page.locator('#exam-q-q1 textarea');
      await q1.fill('إجابة محلية');
      await q1.blur();
      await expect(page.locator('.oex-save-warn')).toBeVisible();
    }
    const map = page.getByRole('navigation', { name: 'خريطة الأسئلة' });
    const dot = (i: number) => map.getByRole('button', { name: new RegExp(`السؤال ${i} من 8`) });
    const current = map.locator('button[aria-current=true]');
    const readingBounds = async () => page.evaluate(() => ({
      top: document.querySelector('.oex-bar')!.getBoundingClientRect().bottom,
      bottom: document.querySelector('.oex-submit-bar')!.getBoundingClientRect().top,
    }));
    const settled = () => expect.poll(() => page.locator('.content').evaluate(async el => {
      const initial = el.scrollTop;
      for (let i = 0; i < 12; i++) await new Promise<void>(resolve => requestAnimationFrame(() => resolve()));
      return initial === el.scrollTop;
    })).toBe(true);
    for (const n of [1, 4, 8]) {
      if (touch) {
        await dot(n).scrollIntoViewIfNeeded(); // Horizontal map only; doesn't reposition paper.
        await dot(n).tap();
      } else if (n === 4) {
        for (const preceding of [1, 2, 3]) {
          await dot(preceding).press('ArrowLeft'); // Physical Left advances in RTL.
          await settled();
        }
      } else {
        await dot(1).press(n === 1 ? 'Home' : 'End');
      }
      const card = page.locator(`#exam-q-q${n}`);
      const prompt = card.locator('.oex-prompt');
      await expect(card).toBeFocused();
      await expect(dot(n)).toHaveAttribute('aria-current', 'true');
      await expect(dot(n)).toHaveAttribute('tabindex', '0');
      await expect(current).toHaveCount(1);
      await expect(map.locator('button[tabindex="0"]')).toHaveCount(1);
      await expect.poll(async () => {
        const band = await readingBounds();
        const box = (await prompt.boundingBox())!;
        return box.y >= band.top - .5 && box.y + box.height <= band.bottom + .5;
      }).toBe(true);
      await settled();
      const promptName = await prompt.innerText();
      expect(promptName).toContain(String(n));
      await page.screenshot({ path: info.outputPath(`reveal-${width}-${theme}-${n}.png`), animations: 'disabled' });
    }
    const answer = page.locator('#exam-q-q8 textarea');
    if (touch && width === 740) {
      const devtools = await context.newCDPSession(page);
      const band = await readingBounds();
      const x = width - 70;
      const start = band.bottom - 6;
      const end = band.top + 6;
      const points = (y: number) => [{ x, y: Math.round(y), id: 1 }];
      for (let pass = 0; pass < 4; pass++) {
        const field = (await answer.boundingBox())!;
        if (Math.min(field.y + field.height, band.bottom) - Math.max(field.y, band.top) >= 43.5) break;
        const from = field.y + field.height > band.bottom ? start : end;
        const to = from === start ? end : start;
        await devtools.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: points(from) });
        for (let i = 1; i <= 12; i++) await devtools.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: points(from + (to - from) * i / 12) });
        // Let the finger come to rest at the end of this deliberately
        // short drag so fling inertia doesn't overshoot the 49px slot.
        await page.waitForTimeout(180);
        await devtools.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
        await settled();
      }
      const bandAfter = await readingBounds();
      const field = (await answer.boundingBox())!;
      const y = Math.max(field.y + 2, bandAfter.top + 2);
      expect(y).toBeLessThan(Math.min(field.y + field.height, bandAfter.bottom));
      const point = [{ x, y: Math.round(y), id: 1 }];
      await devtools.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: point });
      await devtools.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    } else {
      await page.keyboard.press('Tab');
    }
    await expect(answer).toBeFocused();
    await page.keyboard.insertText('نص الإجابة');
    await expect(answer).toHaveValue('نص الإجابة');
    await expect.poll(async () => {
      const band = await readingBounds();
      const box = (await answer.boundingBox())!;
      return Math.min(box.y + box.height, band.bottom) - Math.max(box.y, band.top);
    }).toBeGreaterThanOrEqual(43.5);
    await page.screenshot({ path: info.outputPath(`reveal-${width}-${theme}-answer.png`), animations: 'disabled' });
  });
}
