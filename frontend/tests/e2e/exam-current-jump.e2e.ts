import { expect, test } from './fixtures/e2e';
import { FIXED_NOW_ISO, MY_EXAMS } from './fixtures/api-fixtures';
import { installStatefulApi, statefulOk } from './fixtures/mock-transport';

test.use({ e2eRole: 'STUDENT' });

for (const viewport of [{ width: 740, height: 244 }, { width: 390, height: 844 }]) {
  for (const warning of [false, true]) {
    test(`${viewport.width}×${viewport.height}: question jump owns current until a user scrolls (${warning ? 'failed save' : 'healthy'})`, async ({ page }) => {
      const template = MY_EXAMS[0]!.id;
      await page.setViewportSize(viewport);
      if (viewport.width === 390 && !warning) {
        // Some non-touch engines don't expose these globals. The trusted
        // keyboard path must work independently of both constructors.
        await page.addInitScript(() => {
          Object.defineProperty(window, 'TouchEvent', { value: undefined, configurable: true });
          Object.defineProperty(window, 'PointerEvent', { value: undefined, configurable: true });
        });
      }
      await page.emulateMedia({ reducedMotion: warning ? 'reduce' : 'no-preference' });
        await installStatefulApi(page, [{
        method: 'POST', pattern: `**/api/v1/exams/templates/${template}/start`,
        fulfill: async ({ route }) => statefulOk(route, {
          attemptId: 'jump-current', title: 'اختبار انتقال الأسئلة', durationMin: 15,
          expiresAt: new Date(Date.parse(FIXED_NOW_ISO) + 900_000).toISOString(),
          questions: Array.from({ length: 8 }, (_, i) => ({ id: `q${i + 1}`, type: 'SHORT', prompt: `السؤال ${i + 1}`, choices: null, points: 5 })),
        }),
      }, {
        method: 'POST', pattern: '**/api/v1/exams/attempts/jump-current/answer',
        fulfill: async ({ route }) => warning
          ? route.fulfill({ status: 500, json: { message: 'fixture save failure' } })
          : statefulOk(route, { ok: true }),
      }]);
      await page.goto(`/student/online-exams/${template}`);
      await page.getByRole('button', { name: 'بدء الاختبار' }).click();
      const map = page.getByRole('navigation', { name: 'خريطة الأسئلة' });
      const lastQuestion = page.locator('#exam-q-q8');
      const lastDot = map.getByRole('button', { name: /السؤال 8 من 8/ });
      const current = map.locator('button[aria-current="true"]');
      const roving = map.locator('button[tabindex="0"]');
      if (warning) {
        const answer = page.locator('#exam-q-q1').getByPlaceholder('اكتب إجابتك هنا…');
        await answer.fill('إجابة لم تحفظ بعد');
        await answer.blur();
        await expect(page.locator('.oex-save-warn')).toBeVisible();
      }
      await map.getByRole('button', { name: /السؤال 1 من 8/ }).press('End');
      await expect(lastQuestion).toBeFocused();
      await expect(lastDot).toHaveAttribute('aria-current', 'true');
      await expect(current).toHaveCount(1);
      await expect(roving).toHaveCount(1);
      await expect(lastDot).toHaveAttribute('tabindex', '0');
      await expect(page.getByRole('timer')).toHaveCount(1);
      // The jump itself (including a smooth scroll) may emit several
      // observation callbacks. Wait for the real viewport motion to settle.
      const scrollport = page.locator('.content');
      await expect.poll(() => scrollport.evaluate(async el => {
        const start = el.scrollTop;
        for (let i = 0; i < 8; i++) await new Promise<void>(resolve => requestAnimationFrame(() => resolve()));
        return el.scrollTop === start && start > 0;
      })).toBe(true);
      await expect(lastDot).toHaveAttribute('aria-current', 'true');
      await expect.poll(() => lastQuestion.evaluate(el => el.getBoundingClientRect().top)).toBeLessThan(viewport.height + 80);
      await expect(lastQuestion).toBeFocused();
      const jumpScroll = await scrollport.evaluate(el => el.scrollTop);
      await page.keyboard.press('PageUp');
      await expect.poll(() => scrollport.evaluate(el => el.scrollTop)).toBeLessThan(jumpScroll - 40);
      // A real prompt-aligned jump starts inside Q8, not above its card.
      // Continue scrolling until another card enters the reading band.
      for (let i = 0; viewport.height === 244 && i < 5 && await lastDot.getAttribute('aria-current') === 'true'; i++) {
        const before = await scrollport.evaluate(el => el.scrollTop);
        await page.keyboard.press('PageUp');
        await expect.poll(() => scrollport.evaluate(el => el.scrollTop)).toBeLessThan(before - 15);
        await expect.poll(() => scrollport.evaluate(async el => {
          const start = el.scrollTop;
          for (let j = 0; j < 8; j++) await new Promise<void>(resolve => requestAnimationFrame(() => resolve()));
          return el.scrollTop === start;
        })).toBe(true);
      }
      await expect(lastDot).not.toHaveAttribute('aria-current', 'true');
      await expect(current).toHaveCount(1);
      await expect(roving).toHaveCount(1);
      if (viewport.height === 244) {
        // Revisiting the old jump target after physical handoff may
        // use the browser's normal focus scroll, but must not run the
        // compact jump's own paper placement again.
        await scrollport.evaluate(el => {
          const nativeScrollBy = el.scrollBy.bind(el);
          el.dataset.testPlacementCalls = '0';
          el.scrollBy = ((x?: number | ScrollToOptions, y?: number) => {
            el.dataset.testPlacementCalls = String(Number(el.dataset.testPlacementCalls) + 1);
            if (typeof x === 'number') nativeScrollBy(x, y ?? 0);
            else nativeScrollBy(x);
          }) as Element['scrollBy'];
        });
        await page.keyboard.press('Tab');
        await expect(lastQuestion.locator('textarea')).toBeFocused();
        await scrollport.evaluate(async () => {
          for (let i = 0; i < 8; i++) await new Promise<void>(resolve => requestAnimationFrame(() => resolve()));
        });
        await expect(scrollport).toHaveAttribute('data-test-placement-calls', '0');
      }
    });
  }
}

test.describe('compact RTL touch question map', () => {
  test.use({ hasTouch: true, reducedMotion: 'reduce' });
  for (const { width, warning } of [{ width: 641, warning: true }, { width: 740, warning: false }, { width: 740, warning: true }]) {
    test(`${width}×244: horizontal map swipe preserves the jump; vertical paper swipe takes over (${warning ? 'failed save' : 'healthy'})`, async ({ page, context, browserName }) => {
      test.skip(browserName !== 'chromium', 'Uses trusted Chrome DevTools Protocol touch input.');
      const template = MY_EXAMS[0]!.id;
      await page.setViewportSize({ width, height: 244 });
      await installStatefulApi(page, [{
        method: 'POST', pattern: `**/api/v1/exams/templates/${template}/start`,
        fulfill: async ({ route }) => statefulOk(route, {
          attemptId: 'jump-current', title: 'اختبار انتقال الأسئلة', durationMin: 15,
          expiresAt: new Date(Date.parse(FIXED_NOW_ISO) + 900_000).toISOString(),
          questions: Array.from({ length: 8 }, (_, i) => ({ id: `q${i + 1}`, type: 'SHORT', prompt: `السؤال ${i + 1}`, choices: null, points: 5 })),
        }),
      }, {
        method: 'POST', pattern: '**/api/v1/exams/attempts/jump-current/answer',
        fulfill: async ({ route }) => warning
          ? route.fulfill({ status: 500, json: { message: 'fixture save failure' } })
          : statefulOk(route, { ok: true }),
      }]);
      await page.goto(`/student/online-exams/${template}`);
      await page.getByRole('button', { name: 'بدء الاختبار' }).tap();

      if (warning) {
        const answer = page.locator('#exam-q-q1').getByPlaceholder('اكتب إجابتك هنا…');
        await answer.fill('إجابة لم تحفظ بعد');
        await answer.blur();
        await expect(page.locator('.oex-save-warn')).toBeVisible();
      }
      const map = page.getByRole('navigation', { name: 'خريطة الأسئلة' });
      const last = map.getByRole('button', { name: /السؤال 8 من 8/ });
      const current = map.locator('[aria-current="true"]');
      const paper = page.locator('.content');
      const paperTop = () => paper.evaluate(el => el.scrollTop);
      const settled = () => expect.poll(() => paper.evaluate(async el => {
        const start = el.scrollTop;
        for (let i = 0; i < 12; i++) await new Promise<void>(resolve => requestAnimationFrame(() => resolve()));
        return el.scrollTop === start;
      })).toBe(true);
      const cdp = await context.newCDPSession(page);
      const swipe = async (x1: number, y1: number, x2: number, y2: number) => {
        const send = (type: 'touchStart' | 'touchMove' | 'touchEnd', x: number, y: number) => cdp.send('Input.dispatchTouchEvent', {
          type, touchPoints: type === 'touchEnd' ? [] : [{ x: Math.round(x), y: Math.round(y), id: 1 }],
        });
        await send('touchStart', x1, y1);
        for (let i = 1; i <= 12; i++) await send('touchMove', x1 + (x2 - x1) * i / 12, y1 + (y2 - y1) * i / 12);
        await send('touchEnd', x2, y2);
      };
      await last.scrollIntoViewIfNeeded();
      await last.tap();
      await expect(page.locator('#exam-q-q8')).toBeFocused();
      await expect(last).toHaveAttribute('aria-current', 'true');
      await settled();
      const initialY = await paperTop();
      const mapBox = (await map.boundingBox())!;
      const mapStart = await map.evaluate(el => el.scrollLeft);
      await swipe(mapBox.x + mapBox.width * .75, mapBox.y + mapBox.height / 2,
        mapBox.x + mapBox.width * .28, mapBox.y + mapBox.height / 2);
      await expect.poll(() => map.evaluate(el => el.scrollLeft)).not.toBe(mapStart);
      await settled();
      expect(await paperTop()).toBe(initialY);
      await expect(last).toHaveAttribute('aria-current', 'true');
      const rail = (await page.locator('.oex-bar').boundingBox())!;
      const submit = (await page.locator('.oex-submit-bar').boundingBox())!;
      const x = width - 45;
      const top = rail.y + rail.height + 4;
      const bottom = submit.y - 4;
      await swipe(x, top, x, bottom);
      await expect.poll(paperTop).toBeLessThan(initialY - 15);
      await settled();
      for (let i = 0; i < 5 && await last.getAttribute('aria-current') === 'true'; i++) {
        await swipe(x, top, x, bottom);
        await settled();
      }
      await expect(current).toHaveAccessibleName(/السؤال 7 من 8/);
      const awayY = await paperTop();
      // Re-enter the previously selected question by scrolling paper, not by tapping it again.
      for (let i = 0; i < 5 && await last.getAttribute('aria-current') !== 'true'; i++) {
        await swipe(x, bottom, x, top);
        await settled();
      }
      await expect.poll(paperTop).toBeGreaterThan(awayY + 15);
      await expect(last).toHaveAttribute('aria-current', 'true');
      await expect(current).toHaveCount(1);
      await expect(map.locator('button[tabindex="0"]')).toHaveCount(1);
    });
  }
});
