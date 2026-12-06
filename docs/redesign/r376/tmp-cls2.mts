import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { chromium } from 'playwright';
import { installMockApi, seedSession } from '../../../frontend/tests/e2e/fixtures/mock-transport.ts';
const INIT_SRC = readFileSync(resolve(import.meta.dirname, 'init-page.js'), 'utf8');
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 360, height: 900 }, locale: 'ar-LY', colorScheme: 'light' });
await installMockApi(ctx, { sessionUser: null as never, selectedInstitution: false });
await seedSession(ctx, null as never, { theme: 'light', selectedInstitution: false });
await ctx.addInitScript({ content: INIT_SRC });
const page = await ctx.newPage();
await page.goto('http://127.0.0.1:5173/__brand', { waitUntil: 'networkidle' });
await page.waitForTimeout(1200);
const out = await page.evaluate(`(() => {
  const pick = (sel) => {
    const el = document.querySelector(sel);
    if (!el) return null;
    const texts = Array.from(el.querySelectorAll('*')).filter((n) => (n.textContent || '').trim().length > 2).slice(0, 3);
    return texts.map((t) => {
      const cs = getComputedStyle(t);
      const fam = cs.fontFamily.split(',')[0].replace(/"/g, '');
      return { el: t.tagName + '.' + String(t.className || '').slice(0, 22), ff: cs.fontFamily.slice(0, 44), fw: cs.fontWeight, fs: cs.fontSize, loaded: document.fonts.check(cs.fontWeight + ' ' + cs.fontSize + ' ' + fam) };
    });
  };
  return { plate: pick('.r323b-plate'), sec: pick('.r323b-sec') };
})()`);
console.log(JSON.stringify(out, null, 1));
await browser.close();
