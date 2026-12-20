import { test, expect } from './fixtures/e2e';

for (const viewport of [{ width: 320, height: 740 }, { width: 360, height: 800 }]) {
  for (const reducedMotion of ['reduce', 'no-preference'] as const) {
    test(`the public menu fully reflows and operates at ${viewport.width}px (${reducedMotion})`, async ({ page }) => {
      await page.setViewportSize(viewport);
      await page.emulateMedia({ reducedMotion });
      await page.goto('/');
      // Chromium's 200% root-size proxy for enlarged rem-based text, not
      // a claim that this exercises the browser's native text-only zoom.
      await page.addStyleTag({ content: 'html:has(.terminal-home) { font-size: 200% !important; }' });
      await page.evaluate(() => document.fonts.ready);
      const header = page.getByRole('banner');
      const menu = header.getByRole('button', { name: 'فتح القائمة' });
      const cta = header.getByRole('link', { name: 'ابدأ الآن', exact: true });
      for (const control of [menu, cta]) {
        await expect(control).toBeInViewport({ ratio: 1 });
        expect(await control.evaluate(element => {
          const { left, right, top, bottom, width, height } = element.getBoundingClientRect();
          return width >= 44 && height >= 44 && [
            [left + 4, top + 4], [right - 4, top + 4],
            [left + 4, bottom - 4], [right - 4, bottom - 4],
          ].every(([x, y]) => element.contains(document.elementFromPoint(x!, y!)));
        })).toBe(true);
      }
      await menu.click();
      const dialog = page.getByRole('dialog', { name: 'أُلارا' });
      await expect(dialog.getByRole('button', { name: 'إغلاق القائمة' })).toBeFocused();
      await page.keyboard.press('Escape');
      await expect(dialog).toBeHidden();
      await expect(menu).toBeFocused();
      await menu.press('Enter');
      await dialog.getByRole('link', { name: 'تواصل معنا' }).click();
      await expect(page).toHaveURL(/#contact$/);
      const contact = page.getByRole('heading', { name: 'تواصل معنا' });
      await expect.poll(() => contact.evaluate(heading => {
        const edge = document.querySelector('.tl-header')?.getBoundingClientRect().bottom ?? 0;
        const top = heading.getBoundingClientRect().top;
        return top >= edge && top < innerHeight;
      })).toBe(true);
    });
  }
}
