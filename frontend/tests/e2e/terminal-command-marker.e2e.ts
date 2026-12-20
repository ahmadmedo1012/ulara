import { test, expect } from './fixtures/e2e';
import type { Locator } from '@playwright/test';

const marker = (option: Locator) => option.evaluate(el => {
  const css = getComputedStyle(el, '::before');
  return {
    position: css.position,
    height: parseFloat(css.height),
    width: parseFloat(css.width),
    inlineStart: css.insetInlineStart,
    color: css.backgroundColor,
    transform: css.transform,
    transition: parseFloat(css.transitionDuration),
  };
});

for (const [theme, viewport] of [
  ['light', { width: 390, height: 844 }],
  ['dark', { width: 1440, height: 900 }],
] as const) {
  test.describe(`Command selection marker at ${viewport.width} (${theme})`, () => {
    test.use({ e2eRole: 'STUDENT', themeSeed: theme, viewport });

    test('one visible logical-start marker follows the keyboard and Enter navigates', async ({ page }) => {
      await page.goto('/student/dashboard');
      await expect(page.locator('h1.pf-page-title')).toBeVisible();
      if (viewport.width === 390) await page.getByRole('button', { name: 'البحث والأوامر' }).click();
      else await page.keyboard.press('Control+k');
      const input = page.getByRole('combobox', { name: 'الأوامر والبحث' });
      await expect(input).toBeFocused();
      const list = page.getByRole('listbox', { name: 'الأوامر والنتائج' });
      const schedule = list.getByRole('option', { name: 'الجدول الدراسي' });
      const markerColor = theme === 'light' ? 'rgb(5, 36, 36)' : 'rgb(171, 255, 2)';
      await expect(schedule).toBeVisible();
      await expect(schedule).not.toHaveAttribute('aria-selected', 'true');
      await expect.poll(async () => (await marker(schedule)).transform).toBe('matrix(1, 0, 0, 0, 0, 0)');
      // Dashboard starts selected in the default student command list.
      await input.press('ArrowDown');
      await expect(list.locator('[aria-selected=true]')).toHaveCount(1);
      await expect(schedule).toHaveAttribute('aria-selected', 'true');
      await expect(input).toHaveAttribute('aria-activedescendant', (await schedule.getAttribute('id'))!);
      await expect.poll(() => marker(schedule)).toMatchObject({
        position: 'absolute', width: 2, inlineStart: '0px', color: markerColor,
        transform: 'matrix(1, 0, 0, 1, 0, 0)',
      });
      expect((await marker(schedule)).height).toBeGreaterThan(20);
      await input.press('Enter');
      await expect(page).toHaveURL(/\/student\/schedule$/);
      await expect(input).toBeHidden();
    });
  });
}

test.describe('Command selection in high contrast and reduced motion', () => {
  test.use({ e2eRole: 'STUDENT', forcedColors: 'active', reducedMotion: 'reduce' });

  test('the keyboard marker survives the system palette without a moving reveal', async ({ page }) => {
    await page.goto('/student/dashboard');
    await expect(page.locator('h1.pf-page-title')).toBeVisible();
    await page.keyboard.press('Control+k');
    const input = page.getByRole('combobox', { name: 'الأوامر والبحث' });
    await expect(input).toBeFocused();
    await input.press('ArrowDown');
    const selected = page.locator('.cmd-list .search-row[aria-selected=true]');
    await expect(selected).toHaveCount(1);
    const state = await marker(selected);
    expect(state.color).not.toBe('rgba(0, 0, 0, 0)');
    expect(state.position).toBe('absolute');
    expect(state.transform).toBe('matrix(1, 0, 0, 1, 0, 0)');
    expect(state.transition).toBeLessThanOrEqual(.00001);
    expect(state.height).toBeGreaterThan(20);
    await input.press('Escape');
    await expect(input).toBeHidden();
  });
});


test.describe('Inline command selection', () => {
  test.use({ e2eRole: 'STUDENT', themeSeed: 'light', viewport: { width: 1440, height: 900 } });

  test('the desktop search box uses the same visible keyboard marker', async ({ page }) => {
    await page.goto('/student/dashboard');
    const input = page.locator('.global-search').getByRole('combobox', { name: 'بحث' });
    await input.fill('خوارزم');
    const list = page.getByRole('listbox', { name: 'نتائج البحث والإجراءات' });
    await expect(list.getByRole('option', { name: /مقدمة في الخوارزميات CS-201/ })).toBeVisible();
    await input.press('ArrowDown');
    const selected = list.locator('.search-row[aria-selected=true]');
    await expect(selected).toHaveCount(1);
    await expect(input).toHaveAttribute('aria-activedescendant', (await selected.getAttribute('id'))!);
    await expect.poll(() => marker(selected)).toMatchObject({
      position: 'absolute', width: 2, inlineStart: '0px', color: 'rgb(5, 36, 36)',
      transform: 'matrix(1, 0, 0, 1, 0, 0)',
    });
    expect((await marker(selected)).height).toBeGreaterThan(20);
    await input.press('Escape');
    await expect(list).toBeHidden();
  });
});
