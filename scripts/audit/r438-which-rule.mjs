#!/usr/bin/env node
/** r438-which-rule — dump computed ground + candidate rules for nav.sidebar at phone width. */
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
// open the drawer
const burger = page.locator('.r404-burger, [aria-label*="القائمة"], .topbar button').first();
await burger.click().catch(() => {});
await page.waitForTimeout(700);
const out = await page.evaluate(() => {
  const nav = document.querySelector('nav.sidebar');
  const bg = nav ? getComputedStyle(nav).backgroundColor : null;
  const rules = [];
  for (const sheet of document.styleSheets) {
    let list; try { list = sheet.cssRules; } catch { continue; }
    const href = sheet.href?.split('/').pop() ?? 'inline';
    const walk = (l) => { for (const r of l) {
      if (r.cssRules) { walk(r.cssRules); continue; }
      const st = r.style;
      if (st?.background && st.background !== '' && r.selectorText?.includes('sidebar')) {
        if (st.backgroundColor && st.backgroundColor !== 'rgba(0, 0, 0, 0)' || st.background?.includes('gradient')) {
          rules.push({ href, sel: r.selectorText, bg: st.backgroundColor ?? st.background,
            media: r.parentRule?.conditionText ?? '' });
        }
      }
    } };
    walk(list);
  }
  return { bg, open: nav?.classList.contains('open'), rules: rules.filter(r => /sidebar(?!-)/.test(r.sel)).slice(0, 10) };
});
console.log(JSON.stringify(out, null, 1));
await browser.close();
