import { test, expect } from './fixtures/e2e';

for (const width of [390, 1440]) {
  test.describe(`learner tabs at ${width}px`, () => {
    test.use({ e2eRole: 'ADMIN', viewport: { width, height: 850 }, reducedMotion: 'reduce' });

    test('tabs wrap with one keyboard stop and expose the matching panel', async ({ page }, testInfo) => {
      await page.goto('/institution/students');
      const tabs = page.getByRole('tablist', { name: 'أقسام الطلاب والمتعلمين' }).getByRole('tab');
      const labels = ['السجل العام للمتعلمين', 'التسجيل بالبرامج', 'الشهادات الممنوحة'];
      const active = async (selected: number) => {
        const tab = tabs.nth(selected);
        await expect(tab).toBeFocused();
        await expect(tab).toHaveAttribute('aria-selected', 'true');
        await expect(tab).toHaveAttribute('tabindex', '0');
        for (let i = 0; i < labels.length; i += 1) {
          const other = tabs.nth(i);
          expect(await other.evaluate((el) => {
            const panel = document.getElementById(el.getAttribute('aria-controls') ?? '');
            return panel?.getAttribute('role') === 'tabpanel' && panel.getAttribute('aria-labelledby') === el.id;
          })).toBe(true);
          if (i !== selected) {
            await expect(other).toHaveAttribute('tabindex', '-1');
            await expect(other).toHaveAttribute('aria-selected', 'false');
          }
        }
        const panel = page.getByRole('tabpanel', { name: labels[selected]! });
        await expect(panel).toBeVisible();
        await expect(page.getByRole('tabpanel')).toHaveCount(1);
      };
      await expect(tabs).toHaveCount(3);
      const positions = await tabs.evaluateAll((buttons) => buttons.map((button) => button.getBoundingClientRect().left));
      expect(positions[2]!).toBeLessThan(positions[1]!);
      expect(positions[1]!).toBeLessThan(positions[0]!);
      await tabs.nth(1).focus();
      await active(1);
      await page.keyboard.press('ArrowLeft');
      await active(2); // Physical left neighbor in RTL.
      const credentials = tabs.nth(2);
      await expect.poll(() => credentials.evaluate((button) => {
        // Check what's actually readable. The button's padded edge can
        // straddle a fractional scroll boundary even when the label fits.
        const text = document.createRange();
        text.selectNodeContents(button);
        const label = text.getBoundingClientRect();
        const rail = button.parentElement!.getBoundingClientRect();
        return label.width > 0 && label.left >= rail.left && label.right <= rail.right;
      })).toBe(true);
      await credentials.locator('..').screenshot({ path: testInfo.outputPath('keyboard-focus.png'), animations: 'disabled' });
      await page.keyboard.press('ArrowLeft');
      await active(0); // Wrap from physical left edge to the right edge.
      await page.keyboard.press('ArrowRight');
      await active(2); // Wrap back from the right edge to the left edge.
      await page.keyboard.press('ArrowRight');
      await active(1); // Physical right neighbor in RTL.
      await page.keyboard.press('ArrowRight');
      await active(0);
      await page.keyboard.press('Tab');
      await expect(page.getByRole('combobox', { name: 'تصفية سجل المتعلمين بحالتهم' })).toBeFocused();
      await page.keyboard.press('Shift+Tab');
      await active(0);
      await page.keyboard.press('End');
      await active(2);
      await page.keyboard.press('Tab');
      await expect(page.getByRole('tabpanel', { name: labels[2] })).toBeFocused();
      await tabs.nth(1).click();
      await active(1);
    });
  });
}
