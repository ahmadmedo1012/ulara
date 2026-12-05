/** r395-diag — TEMPORARY (deleted before commit). */
import { test } from './fixtures/e2e';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const AXE_SRC = readFileSync(
  resolve(new URL('.', import.meta.url).pathname, '../../../node_modules/axe-core/axe.min.js'),
  'utf8',
);

const ROUTES: Array<[string, number]> = JSON.parse(
  process.env.DIAG_ROUTES ?? '[["/student/matrix", 390]]',
);

test.use({ e2eRole: 'STUDENT' });

test('diag axe contrast nodes', async ({ page }) => {
  test.setTimeout(120_000);
  for (const [route, width] of ROUTES) {
    await page.setViewportSize({ width, height: 844 });
    await page.goto(`http://127.0.0.1:21409${route}`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(600);
    await page.evaluate(async () => {
      const sc =
        document.querySelector('.has-shell .content') ??
        document.querySelector('.content') ?? document.scrollingElement;
      if (!sc) return;
      for (let y = 0; y < sc.scrollHeight; y += 800) {
        sc.scrollTo(0, y);
        await new Promise((r) => setTimeout(r, 30));
      }
      sc.scrollTo(0, 0);
    });
    await page.waitForTimeout(300);
    await page.addScriptTag({ content: AXE_SRC });
    const out = await page.evaluate(async () => {
      const res = await (window as any).axe.run(document, {
        runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] },
        resultTypes: ['violations'],
      });
      return res.violations
        .filter((v: any) => v.id === 'color-contrast')
        .map((v: any) => v.nodes.map((n: any) => ({
          target: n.target.join(' '),
          html: n.html.slice(0, 200),
          data: n.any?.[0]?.data,
        })));
    });
    console.log(`\n===== ${route} @${width} =====`, JSON.stringify(out, null, 1));
  }
});

test.use({ themeSeed: 'dark' });

test('diag axe contrast nodes (dark)', async ({ page }) => {
  test.setTimeout(120_000);
  for (const [route, width] of ROUTES) {
    await page.setViewportSize({ width, height: 844 });
    await page.goto(`http://127.0.0.1:21409${route}`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(600);
    await page.evaluate(async () => {
      const sc =
        document.querySelector('.has-shell .content') ??
        document.querySelector('.content') ?? document.scrollingElement;
      if (!sc) return;
      for (let y = 0; y < sc.scrollHeight; y += 800) {
        sc.scrollTo(0, y);
        await new Promise((r) => setTimeout(r, 30));
      }
      sc.scrollTo(0, 0);
    });
    await page.waitForTimeout(300);
    await page.addScriptTag({ content: AXE_SRC });
    const out = await page.evaluate(async () => {
      const res = await (window as any).axe.run(document, {
        runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] },
        resultTypes: ['violations'],
      });
      return res.violations
        .filter((v: any) => v.id === 'color-contrast')
        .map((v: any) => v.nodes.map((n: any) => ({
          target: n.target.join(' '),
          html: n.html.slice(0, 200),
          data: n.any?.[0]?.data,
        })));
    });
    console.log(`\n===== DARK ${route} @${width} =====`, JSON.stringify(out, null, 1));
  }
});
