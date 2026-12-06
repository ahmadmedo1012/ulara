import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { chromium } from 'playwright';
import { installMockApi, seedSession } from '../../../frontend/tests/e2e/fixtures/mock-transport.ts';
const INIT_SRC = readFileSync(resolve(import.meta.dirname, 'init-page.js'), 'utf8');
const browser = await chromium.launch();
for (const theme of ['light', 'dark'] as const) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 900 }, locale: 'ar-LY', colorScheme: theme });
  await installMockApi(ctx, { sessionUser: null as never, selectedInstitution: false });
  await seedSession(ctx, null as never, { theme, selectedInstitution: false });
  await ctx.addInitScript({ content: INIT_SRC });
  const page = await ctx.newPage();
  await page.goto('http://127.0.0.1:5173/', { waitUntil: 'networkidle' });
  await page.waitForTimeout(500);
  const out = await page.evaluate(() => {
    const rows = Array.from(document.querySelectorAll('.w369-taste-station')).map((el) => {
      const cs = getComputedStyle(el);
      return { on: el.getAttribute('data-on'), bg: cs.backgroundColor, color: cs.color, txt: el.textContent?.trim().slice(0, 12) };
    });
    const band = document.querySelector('.w369-taste');
    const bcs = band ? getComputedStyle(band) : null;
    return { stations: rows, bandBg: bcs?.backgroundColor, bandColor: bcs?.color };
  });
  console.log('==', theme, JSON.stringify(out, null, 1).slice(0, 900));
  await ctx.close();
}
await browser.close();
