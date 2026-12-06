/* tmp debug — resolve the taste-station contrast collapse */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { chromium } from 'playwright';
import { installMockApi, seedSession } from '../../../frontend/tests/e2e/fixtures/mock-transport.ts';

const INIT_SRC = readFileSync(resolve(import.meta.dirname, 'init-page.js'), 'utf8');
const base = process.env.SWEEP_BASE_URL ?? 'http://127.0.0.1:5173';
const browser = await chromium.launch();
const ctx = await browser.newContext({
  viewport: { width: 390, height: 900 },
  locale: 'ar-LY',
  colorScheme: 'dark',
});
await installMockApi(ctx, { sessionUser: null as never, selectedInstitution: false });
await seedSession(ctx, null as never, { theme: 'dark', selectedInstitution: false });
await ctx.addInitScript({ content: INIT_SRC });
const page = await ctx.newPage();
await page.goto(base + '/', { waitUntil: 'networkidle' });
await page.waitForTimeout(600);
const out = await page.evaluate(() => {
  const el = document.querySelector('ol[aria-label="التأسيس"] > li:nth-child(3) > .w369-taste-station') as HTMLElement | null;
  if (!el) return { err: 'not found' };
  const cs = getComputedStyle(el);
  const chain: Array<{ sel: string; color: string; bg: string }> = [];
  let n: HTMLElement | null = el;
  while (n && chain.length < 6) {
    const s = getComputedStyle(n);
    chain.push({ sel: n.className?.toString().slice(0, 40) || n.tagName, color: s.color, bg: s.backgroundColor });
    n = n.parentElement;
  }
  return {
    stationColor: cs.color,
    inkVar: getComputedStyle(document.documentElement).getPropertyValue('--ink'),
    inkVarOnEl: cs.getPropertyValue('--ink'),
    textVar: cs.getPropertyValue('--text'),
    chain,
  };
});
console.log(JSON.stringify(out, null, 1));
await browser.close();
