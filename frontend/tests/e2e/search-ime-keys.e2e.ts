import { expect, test } from './fixtures/e2e';

const term = '検索入力';
const first = 'أول مقرر تجريبي';
const second = 'ثاني مقرر تجريبي';

for (const width of [390, 1440]) {
  test.describe(`${width}px search composition keys`, () => {
    test.use({ e2eRole: 'STUDENT', viewport: { width, height: 844 }, themeSeed: 'dark', reducedMotion: 'reduce' });

    test('composition candidate keys do not move or activate search options', async ({ page }, info) => {
      await page.route('**/api/v1/search/global?*', async route => {
        const q = new URL(route.request().url()).searchParams.get('q');
        await route.fulfill({ json: { data: {
          courses: q === term ? [
            { id: 'composition-first', title: first, subtitle: '', href: '/student/courses' },
            { id: 'composition-second', title: second, subtitle: '', href: '/student/schedule' },
          ] : [],
          lectures: [], papers: [], tracks: [],
        } } });
      });
      await page.goto('/student/dashboard');
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
      const surface = width === 390 ? page.getByRole('dialog', { name: 'لوحة الأوامر والبحث' }) : page.locator('.global-search');
      const input = surface.getByRole('combobox');
      const firstOption = surface.getByRole('option', { name: first });
      const secondOption = surface.getByRole('option', { name: second });
      await page.keyboard.press(width === 390 ? 'Control+k' : '/');
      await expect(input).toBeFocused();
      await page.keyboard.insertText(term);
      await expect(firstOption).toHaveAttribute('aria-selected', 'true');
      await expect(secondOption).toHaveAttribute('aria-selected', 'false');
      await page.screenshot({ path: info.outputPath('before-composition-keys.png'), animations: 'disabled' });

      // Emulate the DOM key events delivered by an IME while a candidate is
      // active. Playwright does not control an OS candidate window.
      const composingKey = (key: 'ArrowDown' | 'ArrowUp' | 'Enter', legacy = false) => input.evaluate((el, args) => {
        const event = new KeyboardEvent('keydown', {
          key: args.key, isComposing: !args.legacy, bubbles: true, cancelable: true,
          ...(args.legacy ? { keyCode: 229 } : {}),
        });
        el.dispatchEvent(event);
        return { defaultPrevented: event.defaultPrevented, isComposing: event.isComposing, keyCode: event.keyCode };
      }, { key, legacy });
      const down = await composingKey('ArrowDown');
      const selectedAfterDown = await secondOption.getAttribute('aria-selected');
      await page.screenshot({ path: info.outputPath('after-composition-down.png'), animations: 'disabled' });
      const up = await composingKey('ArrowUp');
      const selectedAfterUp = await firstOption.getAttribute('aria-selected');
      const legacyDown = await composingKey('ArrowDown', true);
      const legacyUp = await composingKey('ArrowUp', true);
      const enter = await composingKey('Enter');
      console.log('SEARCH_COMPOSITION ' + JSON.stringify({ width, down, selectedAfterDown, up, selectedAfterUp, legacyDown, legacyUp, enter, pathAfterEnter: new URL(page.url()).pathname }));
      expect(enter).toMatchObject({ defaultPrevented: false, isComposing: true });
      expect(down).toMatchObject({ defaultPrevented: false, isComposing: true });
      expect(up).toMatchObject({ defaultPrevented: false, isComposing: true });
      expect(selectedAfterDown).toBe('false');
      expect(selectedAfterUp).toBe('true');
      expect(legacyDown).toEqual({ defaultPrevented: false, isComposing: false, keyCode: 229 });
      expect(legacyUp).toEqual({ defaultPrevented: false, isComposing: false, keyCode: 229 });
      expect(await composingKey('Enter', true)).toEqual({ defaultPrevented: false, isComposing: false, keyCode: 229 });
      await expect(page).toHaveURL(/\/student\/dashboard$/);
      await expect(input).toBeFocused();
      await expect(input).toHaveValue(term);
      await expect(firstOption).toHaveAttribute('aria-selected', 'true');
      await expect(secondOption).toHaveAttribute('aria-selected', 'false');
      await page.screenshot({ path: info.outputPath('after-composition-keys.png'), animations: 'disabled' });

      await page.keyboard.press('ArrowDown');
      await expect(secondOption).toHaveAttribute('aria-selected', 'true');
      await page.keyboard.press('Enter');
      await expect(page).toHaveURL(/\/student\/schedule$/);
    });
  });
}
