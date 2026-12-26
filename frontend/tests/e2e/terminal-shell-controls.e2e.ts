import { test, expect } from './fixtures/e2e';
import type { Locator } from '@playwright/test';
import { installStatefulApi, statefulOk } from './fixtures/mock-transport';

// Read the actual foreground and painted background, including the topbar
// behind a transparent control. A visible ring alone cannot protect a label.
async function labelContrast(control: Locator): Promise<number> {
  return control.evaluate((target) => {
    const color = (value: string) => (value.match(/[\d.]+/g) ?? []).map(Number);
    const luminance = (rgb: number[]) => rgb.slice(0, 3).reduce((sum, raw, i) => {
      const value = raw / 255;
      return sum + (value <= .04045 ? value / 12.92 : ((value + .055) / 1.055) ** 2.4) * ([.2126, .7152, .0722][i] ?? 0);
    }, 0);
    const foreground = luminance(color(getComputedStyle(target).color));
    let background: number[] = [255, 255, 255];
    for (let el: Element | null = target; el; el = el.parentElement) {
      const rgba = color(getComputedStyle(el).backgroundColor);
      if (rgba.length === 3 || rgba[3] === 1) { background = rgba; break; }
    }
    const ground = luminance(background);
    return (Math.max(foreground, ground) + .05) / (Math.min(foreground, ground) + .05);
  });
}

for (const theme of ['light', 'dark'] as const) {
  test.describe(`Terminal shell control states (${theme})`, () => {
    test.use({ e2eRole: 'QUALITY', themeSeed: theme, viewport: { width: 1440, height: 900 } });

    test('quiet menu stays readable and opens from visible keyboard focus', async ({ page }) => {
      await page.goto('/quality/dashboard');
      const menu = page.getByRole('button', { name: 'القائمة الكاملة', exact: true });
      await expect(menu).toBeVisible();
      const restInk = await menu.evaluate(el => getComputedStyle(el).color);
      await menu.hover();
      await expect.poll(() => labelContrast(menu)).toBeGreaterThanOrEqual(4.5);
      await expect(menu).toHaveCSS('color', restInk);
      await page.mouse.down();
      await expect(menu).not.toHaveCSS('transform', 'none');
      await expect.poll(() => labelContrast(menu)).toBeGreaterThanOrEqual(4.5);
      // Release off the control to test the independent keyboard path.
      await page.mouse.move(0, 0);
      await page.mouse.up();
      await menu.focus();
      await page.keyboard.press('Shift+Tab');
      await page.keyboard.press('Tab');
      await expect(menu).toBeFocused();
      await expect(menu).toHaveCSS('outline-style', 'solid');
      await expect(menu).toHaveCSS('outline-width', '2px');
      await expect.poll(() => labelContrast(menu)).toBeGreaterThanOrEqual(4.5);
      await menu.press('Enter');
      await expect(page.locator('#fullscreen-menu')).toBeVisible();
      await page.keyboard.press('Escape');
      await expect(page.locator('#fullscreen-menu')).toBeHidden();
      await expect(menu).toBeFocused();
    });

    test('primary hover shades only the fill and keeps its navigation live', async ({ page }) => {
      await page.goto('/quality/dashboard');
      const reports = page.locator('main a.btn.primary[href="/quality/reports"]');
      await expect(reports).toBeVisible();
      const fill = () => reports.evaluate(el => {
        const pseudo = getComputedStyle(el, '::before');
        return { color: pseudo.backgroundColor, transform: pseudo.transform, origin: pseudo.transformOrigin };
      });
      await expect(reports).toHaveCSS('background-color', 'rgb(171, 255, 2)');
      await expect(reports).toHaveCSS('color', 'rgb(5, 36, 36)');
      await expect.poll(fill).toMatchObject({ transform: 'matrix(1, 0, 0, 0, 0, 0)', color: 'rgb(154, 229, 0)' });
      const height = await reports.evaluate(el => el.clientHeight);
      expect((await fill()).origin.split(' ')[1]).toBe(`${height}px`);
      await reports.hover();
      await expect.poll(fill).toMatchObject({ transform: 'matrix(1, 0, 0, 1, 0, 0)' });
      await expect(reports).toHaveCSS('color', 'rgb(5, 36, 36)');
      await reports.click();
      await expect(page).toHaveURL(/\/quality\/reports$/);
    });
  });
}

test.describe('Terminal shell touch and reduced motion', () => {
  test.use({ e2eRole: 'QUALITY', viewport: { width: 430, height: 932 }, reducedMotion: 'reduce' });

  test('a primary tap leaves no hover state and still follows its route', async ({ page, context }) => {
    const touch = await context.newCDPSession(page);
    await touch.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 1 });
    await page.goto('/quality/dashboard');
    expect(await page.evaluate(() => matchMedia('(hover: none) and (pointer: coarse)').matches)).toBe(true);
    const reports = page.locator('main a.btn.primary[href="/quality/reports"]');
    await expect(reports).toBeVisible();
    const state = () => reports.evaluate(el => {
      const pseudo = getComputedStyle(el, '::before');
      return { transform: pseudo.transform, transition: pseudo.transitionDuration, height: el.getBoundingClientRect().height };
    });
    const rest = await state();
    expect(rest.transform).toBe('matrix(1, 0, 0, 0, 0, 0)');
    expect(parseFloat(rest.transition)).toBeLessThanOrEqual(.00001);
    expect(rest.height).toBeGreaterThanOrEqual(44);
    await reports.scrollIntoViewIfNeeded();
    const rect = (await reports.boundingBox())!;
    await touch.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 }] });
    await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await expect(page).toHaveURL(/\/quality\/reports$/);
    await expect(reports).toHaveCount(0);
    await page.goBack();
    await expect(reports).toBeVisible();
    expect((await state()).transform).toBe('matrix(1, 0, 0, 0, 0, 0)');
  });
});


test.describe('Terminal shell disabled primary', () => {
  test.use({ e2eRole: 'TEACHER', viewport: { width: 1440, height: 900 } });

  test('attendance without a roster keeps save disabled and unanimated', async ({ page }) => {
    await installStatefulApi(page, [{
      method: 'GET', pattern: '**/api/v1/teacher/offerings/*/students',
      fulfill: ({ route }) => statefulOk(route, []),
    }]);
    await page.goto('/teacher/attendance');
    const save = page.getByRole('button', { name: 'حفظ السجلّ' });
    await expect(save).toBeVisible();
    await expect(save).toBeDisabled();
    await save.hover();
    await expect(save).toHaveCSS('transform', 'none');
    await expect(save).toHaveCSS('cursor', 'not-allowed');
    expect(await save.evaluate(el => getComputedStyle(el, '::before').transform)).toBe('matrix(1, 0, 0, 0, 0, 0)');
  });
});
