import type { Locator } from '@playwright/test';
import { test, expect } from './fixtures/e2e';

async function expectRing(field: Locator, forced: boolean) {
  await expect(field).toBeFocused();
  await expect(field).toHaveCSS('outline-style', 'solid');
  await expect(field).toHaveCSS('outline-width', forced ? '3px' : '2px');
}

for (const theme of ['light', 'dark'] as const) {
  for (const forced of [false, true]) {
    test.describe(`${theme} ${forced ? 'forced-colors' : 'normal colors'}`, () => {
      test.use({
        e2eRole: 'STUDENT',
        colorScheme: theme,
        forcedColors: forced ? 'active' : 'none',
        viewport: { width: 390, height: 844 },
      });

      test('assignment modal separates keyboard focus from error and returns focus', async ({ page }) => {
        await page.addInitScript((mode) => {
          localStorage.setItem('ulara-theme', JSON.stringify({ state: { mode }, version: 0 }));
        }, theme);
        await page.goto('/student/courses');
        const open = page.getByRole('button', { name: /تسليم/ }).first();
        await open.focus();
        await page.keyboard.press('Enter');
        const modal = page.getByRole('dialog');
        const answer = modal.getByPlaceholder('اكتب إجابتك هنا…');
        const submit = modal.getByRole('button', { name: 'تسليم الواجب' });
        await expect(modal).toBeVisible();
        await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
        if (!forced) {
          await expect(submit).toHaveCSS('background-color', theme === 'light' ? 'rgb(37, 64, 217)' : 'rgb(138, 160, 255)');
          await expect(submit).toHaveCSS('color', theme === 'light' ? 'rgb(255, 255, 255)' : 'rgb(19, 23, 35)');
        }
        // Walk the dialog from the close button to the first input with a real Tab.
        await modal.getByRole('button', { name: /إغلاق/ }).focus();
        await page.keyboard.press('Tab');
        await expectRing(answer, forced);
        if (!forced) {
          await expect(answer).toHaveCSS('outline-color', theme === 'light' ? 'rgb(37, 64, 217)' : 'rgb(138, 160, 255)');
        }

        await submit.focus();
        await page.keyboard.press('Enter');
        await expect(answer).toHaveAttribute('aria-invalid', 'true');
        await expectRing(answer, forced);
        if (!forced) {
          await expect(answer).toHaveCSS('border-top-color', theme === 'light' ? 'rgb(194, 58, 58)' : 'rgb(240, 128, 127)');
        }
        if (process.env.OP_FOCUS_SHOTS && !forced) await modal.screenshot({ path: `${process.env.OP_FOCUS_SHOTS}/ulara-invalid-${theme}.png` });
        await page.keyboard.press('Escape');
        await expect(modal).toBeHidden();
        await expect(open).toBeFocused();
      });
    });
  }

  test.describe(`${theme} pre-paint chrome`, () => {
    test.use({ e2eRole: 'guest', colorScheme: theme === 'light' ? 'dark' : 'light' });
    test('explicit theme controls chrome and boot plate before React runs', async ({ page }) => {
      await page.addInitScript((mode) => {
        localStorage.setItem('ulara-theme', JSON.stringify({ state: { mode }, version: 0 }));
      }, theme);
      await page.route(/\/src\/main\.tsx(?:\?|$)/, (route) => route.abort());
      await page.goto('/auth');
      const html = page.locator('html');
      const expected = theme === 'light' ? ['#F5F1E8', 'rgb(245, 241, 232)'] : ['#131723', 'rgb(19, 23, 35)'];
      await expect(html).toHaveAttribute('data-theme', theme);
      await expect(page.locator('meta[name="theme-color"]').first()).toHaveAttribute('content', expected[0]!);
      await expect(page.locator('meta[name="theme-color"]').last()).toHaveAttribute('content', expected[0]!);
      await expect(page.locator('.ula-boot-plate')).toHaveCSS('background-color', expected[1]!);
      await html.evaluate((element, otherTheme) => element.setAttribute('data-theme', otherTheme), theme === 'light' ? 'dark' : 'light');
      await expect(page.locator('meta[name="theme-color"]').first()).toHaveAttribute('content', theme === 'light' ? '#131723' : '#F5F1E8');
    });
  });

  test.describe(`${theme} sticky scrollport`, () => {
    test.use({ e2eRole: 'STUDENT', reducedMotion: 'reduce', viewport: { width: 1280, height: 800 } });
    test('keyboard keeps the sticky head/key cell and scrolled field unobscured', async ({ page }) => {
      await page.addInitScript((mode) => {
        localStorage.setItem('ulara-theme', JSON.stringify({ state: { mode }, version: 0 }));
      }, theme);
      await page.goto('/student/courses');
      await expect(page.getByRole('main')).toBeVisible();
      await page.evaluate(() => {
        const host = document.querySelector('.content-inner')!;
        for (const variant of ['primary', 'accent']) {
          const button = document.createElement('button');
          button.className = `btn ${variant}`;
          button.textContent = `Probe ${variant}`;
          host.prepend(button);
        }
        const legacy = document.createElement('button');
        legacy.className = 'btn accent';
        legacy.textContent = 'Probe legacy accent';
        document.body.prepend(legacy);
      });
      const primary = page.getByRole('button', { name: 'Probe primary' });
      const accent = page.getByRole('button', { name: 'Probe accent' });
      const fill = theme === 'light' ? 'rgb(37, 64, 217)' : 'rgb(138, 160, 255)';
      const ink = theme === 'light' ? 'rgb(255, 255, 255)' : 'rgb(19, 23, 35)';
      await expect(primary).toHaveCSS('background-color', fill);
      await expect(primary).toHaveCSS('color', ink);
      await expect(accent).toHaveCSS('background-color', fill);
      await expect(accent).toHaveCSS('color', ink);
      await accent.hover();
      await page.mouse.down();
      await expect(accent).toHaveCSS('color', ink);
      await page.mouse.up();
      const legacy = page.getByRole('button', { name: 'Probe legacy accent' });
      const legacyFill = theme === 'light' ? 'rgb(250, 54, 0)' : 'rgb(241, 85, 52)';
      await expect(legacy).toHaveCSS('background-color', legacyFill);
      await expect(legacy).toHaveCSS('color', 'rgb(18, 18, 18)');
      await legacy.hover();
      await page.mouse.down();
      await expect(legacy).toHaveCSS('color', 'rgb(18, 18, 18)');
      await page.mouse.up();
      await page.mouse.move(0, 0);
      await page.keyboard.press('Tab');
      // Exercise the shared sticky styles, including the opt-in key column.
      // Mount just the fixture markup under the real app stylesheet cascade.
      await page.evaluate(() => {
        const panel = document.createElement('div');
        panel.id = 'sticky-focus-probe';
        panel.className = 'table-wrap sticky';
        panel.style.cssText = 'inline-size:min(480px, calc(100vw - 16px));block-size:300px;position:fixed;inset:100px auto auto 8px;z-index:99';
        panel.style.setProperty('--table-key-width', '88px');
        panel.innerHTML = '<table class="table" style="min-inline-size:700px"><thead><tr><th class="sticky-col" style="inline-size:88px" tabindex="0">الطالب</th><th>الملاحظات</th></tr></thead><tbody></tbody></table>';
        const tbody = panel.querySelector('tbody')!;
        for (let i = 0; i < 16; i++) {
          const row = tbody.insertRow();
          const key = row.insertCell();
          key.className = 'sticky-col';
          key.textContent = String(i + 1);
          const content = row.insertCell();
          const input = document.createElement('input');
          input.className = 'input';
          input.style.inlineSize = '180px';
          input.setAttribute('aria-label', `Note ${i + 1}`);
          content.append(input);
        }
        document.body.append(panel);
      });
      const panel = page.locator('#sticky-focus-probe');
      const key = panel.getByRole('columnheader', { name: 'الطالب' });
      const first = panel.getByRole('textbox', { name: 'Note 1', exact: true });
      const last = panel.getByRole('textbox', { name: 'Note 16', exact: true });
      await panel.evaluate((node) => { node.scrollTop = 700; node.scrollLeft = -80; });
      await key.evaluate((node) => node.focus({ preventScroll: true }));
      await expectRing(key, false);
      await expect(key).toHaveCSS('outline-offset', '-3px');
      const pinned = await panel.evaluate((node) => {
        const wrap = node.getBoundingClientRect();
        const cell = node.querySelector('th')!.getBoundingClientRect();
        return { y: node.scrollTop, x: node.scrollLeft, top: cell.top - wrap.top, inlineStart: wrap.right - cell.right };
      });
      expect(pinned.y).toBeGreaterThan(0);
      expect(pinned.x).toBeLessThan(0);
      expect(pinned.top).toBeLessThanOrEqual(2);
      expect(pinned.inlineStart).toBeLessThanOrEqual(2);
      await page.keyboard.press('Tab');
      await expectRing(first, false);
      await panel.evaluate((node) => { node.scrollLeft = -80; });
      await last.focus();
      await expectRing(last, false);
      await expect.poll(async () => {
        const field = (await last.boundingBox())!;
        const wrap = (await panel.boundingBox())!;
        const header = (await key.boundingBox())!;
        return field.y >= header.y + header.height + 4 && field.y + field.height + 4 <= wrap.y + wrap.height
          && field.x >= wrap.x + 4 && field.x + field.width + 4 <= wrap.x + wrap.width;
      }).toBe(true);
      expect(await last.evaluate((field) => {
        const r = field.getBoundingClientRect();
        return [r.left + 2, r.right - 2].every((x) => document.elementFromPoint(x, r.top + r.height / 2) === field);
      })).toBe(true);
      if (process.env.OP_FOCUS_SHOTS) await panel.screenshot({ path: `${process.env.OP_FOCUS_SHOTS}/ulara-sticky-${theme}.png` });
      for (const width of [360, 390]) {
        await page.setViewportSize({ width, height: 844 });
        await expect.poll(() => page.evaluate((w) => matchMedia(`(width: ${w}px)`).matches, width)).toBe(true);
        await panel.evaluate((node, w) => {
          node.style.setProperty('inline-size', `${w - 16}px`, 'important');
          node.style.setProperty('max-inline-size', `${w - 16}px`, 'important');
          node.style.setProperty('min-inline-size', '0', 'important');
        }, width);
        await expect.poll(() => panel.evaluate((node) => node.clientWidth)).toBeLessThan(width);
        const size = await panel.evaluate((node) => {
          node.scrollLeft = -160;
          return { left: node.scrollLeft, client: node.clientWidth, scroll: node.scrollWidth };
        });
        expect(size.scroll).toBeGreaterThan(size.client);
        expect(size.left).toBeLessThanOrEqual(-160);
      }
    });
  });
}
