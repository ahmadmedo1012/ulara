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

for (const failed of [false, true]) for (const reduced of [false, true]) {
  test(`cold paper Home: ${failed ? 'warning' : 'healthy'}, ${reduced ? 'reduced' : 'smooth'} uses one placement at the sticky seat`, async ({ page }, info) => {
    const template = MY_EXAMS[0]!.id;
    await page.setViewportSize({ width: 740, height: 244 });
    await page.emulateMedia({ reducedMotion: reduced ? 'reduce' : 'no-preference' });
    await installStatefulApi(page, [{
      method: 'POST', pattern: `**/api/v1/exams/templates/${template}/start`,
      fulfill: ({ route }) => statefulOk(route, {
        attemptId: 'cold-home', title: 'اختبار قصير وعنوان طويل في نمط الهاتف', durationMin: 15,
        expiresAt: new Date(Date.parse(FIXED_NOW_ISO) + 900_000).toISOString(),
        questions: Array.from({ length: 8 }, (_, i) => ({ id: `q${i + 1}`, type: 'SHORT', prompt: `نص السؤال ${i + 1} المقروء`, choices: null, points: 5 })),
      }),
    }, {
      method: 'POST', pattern: '**/api/v1/exams/attempts/cold-home/answer',
      fulfill: ({ route }) => failed
        ? route.fulfill({ status: 500, json: { message: 'fixture save failure' } })
        : statefulOk(route, { ok: true }),
    }]);
    await page.goto(`/student/online-exams/${template}`);
    await page.getByRole('button', { name: 'بدء الاختبار' }).click();
    const paper = page.locator('.content');
    const map = page.getByRole('navigation', { name: 'خريطة الأسئلة' });
    const first = map.getByRole('button', { name: /السؤال 1 من 8/ });
    const firstAnswer = page.locator('#exam-q-q1 textarea');
    if (failed) {
      await firstAnswer.fill('إجابة محلية');
      await firstAnswer.blur();
      await expect(page.locator('.oex-save-warn')).toBeVisible();
    }
    // The pre-start button click scrolls the cover and the SPA retains
    // that coordinate. Return to the native paper origin (no map jump).
    await page.locator('#exam-q-q1').focus();
    await page.keyboard.press('Control+Home');
    await expect.poll(() => paper.evaluate(el => el.scrollTop)).toBe(0);
    await first.focus();
    const before = await paper.evaluate(el => {
      const rail = el.querySelector('.oex-bar')!.getBoundingClientRect();
      return { scroll: el.scrollTop, rail: rail.top, seat: el.getBoundingClientRect().top + el.clientTop };
    });
    expect(before.scroll).toBe(0);
    expect(before.rail).toBeGreaterThan(before.seat + 1);
    await paper.evaluate(el => {
      for (const method of ['scrollTo', 'scrollBy', 'scroll'] as const) {
        const original = el[method].bind(el);
        el[method] = ((...args: unknown[]) => {
          const requests = Number(el.getAttribute('data-test-paper-placements') || 0);
          el.setAttribute('data-test-paper-placements', String(requests + 1));
          return Reflect.apply(original, el, args);
        }) as typeof el[typeof method];
      }
    });
    await page.keyboard.press('Home');
    const firstCard = page.locator('#exam-q-q1');
    await expect(firstCard).toBeFocused();
    await expect(first).toHaveAttribute('aria-current', 'true');
    const measure = () => paper.evaluate(el => {
      const rail = el.querySelector('.oex-bar')!.getBoundingClientRect();
      const prompt = el.querySelector('#exam-q-q1 .oex-prompt')!.getBoundingClientRect();
      const submit = el.querySelector('.oex-submit-bar')!.getBoundingClientRect();
      return { scroll: el.scrollTop, rail: rail.top, top: rail.bottom, start: prompt.top, end: prompt.bottom, bottom: submit.top };
    });
    await expect.poll(async () => {
      const m = await measure();
      return m.scroll > 0 && Math.abs(m.rail - before.seat) < .5 && m.start >= m.top - .5 && m.end <= m.bottom + .5;
    }).toBe(true);
    await expect.poll(() => paper.evaluate(async el => {
      const position = el.scrollTop;
      for (let i = 0; i < 12; i++) await new Promise<void>(resolve => requestAnimationFrame(() => resolve()));
      return el.scrollTop === position;
    })).toBe(true);
    const after = await measure();
    expect(after.start).toBeGreaterThanOrEqual(after.top - .5);
    expect(after.end).toBeLessThanOrEqual(after.bottom + .5);
    await expect(paper).toHaveAttribute('data-test-paper-placements', '1');
    await info.attach('cold-home-geometry', { body: JSON.stringify({ before, after }), contentType: 'application/json' });
    await page.screenshot({ path: info.outputPath('cold-home.png'), animations: 'disabled' });
    await page.keyboard.press('Tab');
    await expect(firstAnswer).toBeFocused();

    // Establish Q1 via the real jump, then try to change it to Q8
    // after a real resize closes the reading band even when seated.
    await firstAnswer.blur();
    await first.focus();
    await page.setViewportSize({ width: 740, height: 154 });
    const closed = await measure();
    expect(closed.top).toBeGreaterThanOrEqual(closed.bottom);
    const last = map.getByRole('button', { name: /السؤال 8 من 8/ });
    await expect(first).toHaveAttribute('aria-current', 'true');
    await expect(last).not.toHaveAttribute('aria-current', 'true');
    await paper.evaluate(el => el.removeAttribute('data-test-paper-placements'));
    await page.keyboard.press('End');
    await expect(first).toBeFocused();
    await expect(paper).not.toHaveAttribute('data-test-paper-placements');
    expect(await paper.evaluate(el => el.scrollTop)).toBe(closed.scroll);
    await expect(first).toHaveAttribute('aria-current', 'true');
    await expect(last).not.toHaveAttribute('aria-current', 'true');
    await page.setViewportSize({ width: 740, height: 244 });
    await page.keyboard.press('End');
    const lastCard = page.locator('#exam-q-q8');
    await expect(lastCard).toBeFocused();
    await expect(last).toHaveAttribute('aria-current', 'true');
    await expect.poll(() => lastCard.locator('.oex-prompt').evaluate(el => {
      const q = el.getBoundingClientRect();
      return q.top >= document.querySelector('.oex-bar')!.getBoundingClientRect().bottom - .5 &&
        q.bottom <= document.querySelector('.oex-submit-bar')!.getBoundingClientRect().top + .5;
    })).toBe(true);
    await expect(paper).toHaveAttribute('data-test-paper-placements', '1');
    await page.keyboard.press('Tab');
    const lastAnswer = lastCard.locator('textarea');
    await expect(lastAnswer).toBeFocused();

    // Some resized viewports have no band before the rail docks but
    // enough room after it docks. That is still a valid, single jump.
    const lastSave = page.waitForResponse(response => {
      const request = response.request();
      return request.method() === 'POST' && response.url().endsWith('/attempts/cold-home/answer')
        && request.postDataJSON()?.questionId === 'q8';
    });
    await lastAnswer.blur();
    await lastSave;
    await expect(lastCard.locator('.sg-flag')).toHaveAttribute('data-tone', failed ? 'danger' : 'positive');
    await first.focus();
    // Recreate the cold origin after the prior interaction, not as part
    // of the Home key being tested. The blur-save can still have changed
    // the rail and triggered native anchoring on the path back to zero.
    await paper.evaluate(el => { el.scrollTop = 0; });
    await expect.poll(() => paper.evaluate(el => el.scrollTop)).toBe(0);
    const undocked = await measure();
    const shortHeight = Math.floor(244 - (undocked.bottom - undocked.top) - 1);
    await page.setViewportSize({ width: 740, height: shortHeight });
    const preDock = await measure();
    expect(preDock.scroll).toBe(0);
    expect(preDock.rail).toBeGreaterThan(before.seat + 1);
    expect(preDock.top).toBeGreaterThanOrEqual(preDock.bottom);
    await paper.evaluate(el => el.removeAttribute('data-test-paper-placements'));
    await page.keyboard.press('Home');
    await expect(firstCard).toBeFocused();
    await expect.poll(async () => {
      const m = await measure();
      return m.scroll > 0 && Math.abs(m.rail - before.seat) < .5 && m.start >= m.top - .5 && m.end <= m.bottom + .5;
    }).toBe(true);
    await expect(paper).toHaveAttribute('data-test-paper-placements', '1');
    const postDock = await measure();
    await info.attach('resize-band-geometry', { body: JSON.stringify({ closed, preDock, postDock }), contentType: 'application/json' });
    await page.screenshot({ path: info.outputPath('reopened-band.png'), animations: 'disabled' });
  });
}
