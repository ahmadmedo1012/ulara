#!/usr/bin/env node
/** r438-drawer-pairs — drawer OPEN, per-row fg/bg exactly like the B1 contract. */
import { chromium } from 'playwright';
import { resolve } from 'node:path';
const REPO = resolve(import.meta.dirname ?? new URL('.', import.meta.url).pathname, '../..');
const { installMockApi, seedSession } = await import(resolve(REPO, 'frontend/tests/e2e/fixtures/mock-transport.ts'));
const { STUDENT_USER } = await import(resolve(REPO, 'frontend/tests/e2e/fixtures/api-fixtures.ts'));

const theme = process.argv[2] ?? 'light';
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, locale: 'ar-LY', colorScheme: theme, reducedMotion: 'no-preference', hasTouch: true, isMobile: true });
await installMockApi(ctx, { sessionUser: STUDENT_USER });
await seedSession(ctx, STUDENT_USER, { theme });
const page = await ctx.newPage();
await page.goto('http://localhost:4173/student/dashboard', { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(1800);
await page.click('.topbar-mobile-toggle');
await page.waitForSelector('nav.sidebar.open', { timeout: 5000 }).catch(() => {});
await page.waitForTimeout(700);
const out = await page.evaluate(() => {
  const nav = document.querySelector('nav.sidebar');
  const drawerBg = nav ? getComputedStyle(nav).backgroundColor : null;
  const rows = [...document.querySelectorAll('.sidebar .nav-item')].slice(0, 40).map((el) => {
    const cs = getComputedStyle(el);
    const label = el.querySelector('.nav-label');
    const fg = getComputedStyle((label ?? el)).color;
    const own = cs.backgroundColor;
    return { text: (label?.textContent ?? '').trim().slice(0, 22), on: el.classList.contains('on'), fg, own,
      cls: String(el.className).split(' ').filter(c => !['nav-item'].includes(c)).join('.') };
  });
  // the sheet's own paint chain — what sits behind nav.sidebar?
  const chain = [];
  let cur = nav;
  while (cur) { const cs = getComputedStyle(cur); chain.push({ el: `${cur.tagName.toLowerCase()}.${String(cur.className).split(' ').slice(0,2).join('.')}`, bg: cs.backgroundColor, pos: cs.position }); cur = cur.parentElement; }
  return { drawerBg, rows, allCount: rows.length, chain: chain.slice(0, 6) };
});
console.log(JSON.stringify(out, null, 1));
await browser.close();
