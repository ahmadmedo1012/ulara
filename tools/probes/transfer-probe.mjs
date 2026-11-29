import { chromium } from 'playwright-core';
const browser = await chromium.launch({ args: ['--no-sandbox'] });
const ctx = await browser.newContext({ viewport: { width: 360, height: 800 } });
const page = await ctx.newPage();
const rows = [];
page.on('response', async (r) => {
  const b = await r.body().catch(() => null);
  if (b) rows.push([b.length, r.url()]);
});
await page.goto('http://127.0.0.1:4173/', { waitUntil: 'load' });
await page.waitForTimeout(2500);
rows.sort((a, b) => b[0] - a[0]);
console.log('total', rows.reduce((s, r) => s + r[0], 0));
console.log(rows.slice(0, 8).map(([n, u]) => `${n} ${u}`).join('\n'));
await browser.close();
