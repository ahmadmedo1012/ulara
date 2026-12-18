#!/usr/bin/env node
/* r445-auth-geom — does the fixed landing nav (header.w369-nav.p369-nav)
   overlap the auth sheet's demo-credential block at scroll 0, and does the
   page actually scroll? Measures overlap px² + clearance at 1440 and 390. */
import { chromium } from 'playwright';
import { resolve } from 'node:path';

const REPO = resolve(import.meta.dirname, '../..');
const { installMockApi, seedSession } = await import(
  resolve(REPO, 'frontend/tests/e2e/fixtures/mock-transport.ts')
);

const BASE = 'http://127.0.0.1:4173';
const browser = await chromium.launch();

const MEASURE = () => {
  const nav = document.querySelector('header.w369-nav.p369-nav');
  const cred = document.querySelector('.auth-demo-cred, [class*="auth-demo"]');
  const nr = nav ? nav.getBoundingClientRect() : null;
  const cr = cred ? cred.getBoundingClientRect() : null;
  let overlap = 0;
  if (nr && cr) {
    const ix = Math.max(0, Math.min(nr.right, cr.right) - Math.max(nr.left, cr.left));
    const iy = Math.max(0, Math.min(nr.bottom, cr.bottom) - Math.max(nr.top, cr.top));
    overlap = Math.round(ix * iy);
  }
  return {
    nav: nr ? { top: Math.round(nr.top), bottom: Math.round(nr.bottom), pos: getComputedStyle(nav).position } : null,
    cred: cr ? { top: Math.round(cr.top), bottom: Math.round(cr.bottom) } : null,
    overlap,
    scrollY: Math.round(window.scrollY),
    docH: document.body.scrollHeight,
    viewportH: window.innerHeight,
    scrolls: document.body.scrollHeight > window.innerHeight + 4,
  };
};

for (const [w, h] of [[1440, 900], [390, 844]]) {
  const context = await browser.newContext({ viewport: { width: w, height: h } });
  await installMockApi(context, { sessionUser: null });
  await seedSession(context, null, { theme: 'light' });
  const page = await context.newPage();
  await page.goto(`${BASE}/auth`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(2200);
  const m = await page.evaluate(MEASURE);
  console.log(`=== /auth @${w} ===`);
  console.log(JSON.stringify(m, null, 2));
  await context.close();
}
await browser.close();