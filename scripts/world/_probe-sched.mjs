import { chromium } from '@playwright/test';
import { tsImport } from 'tsx/esm/api';
const ROOT = '/home/z/my-project/ulara';
const mod = await tsImport(new URL(`file://${ROOT}/frontend/tests/e2e/fixtures/mock-transport.ts`).href, import.meta.url);
const { installMockApi, seedSession } = mod;
const STUDENT_USER = { id: 'usr_e2e_student', email: 'student@zu.edu.ly', firstName: 'أحمد', lastName: 'المبروك', role: 'STUDENT', avatarColor: '#2563eb', avatarInitials: 'أم', scopeFacultyId: null };
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, locale: 'ar-LY', timezoneId: 'UTC' });
await ctx.addInitScript(() => { sessionStorage.setItem('ulara-intro-skip', '1'); });
await seedSession(ctx, STUDENT_USER, { theme: 'light' });
await installMockApi(ctx, { sessionUser: STUDENT_USER });
const page = await ctx.newPage();
await page.goto('http://localhost:3000/student/schedule', { waitUntil: 'networkidle' });
await page.waitForTimeout(600);
const info = await page.evaluate(() => {
  const t = [...document.querySelectorAll('.sg-title')].slice(0, 4).map(el => {
    const cs = getComputedStyle(el);
    const r = el.getBoundingClientRect();
    const parent = el.parentElement;
    const pcs = getComputedStyle(parent);
    const pr = parent.getBoundingClientRect();
    const sec = el.closest('.sg-section');
    const head = el.closest('.sg-head');
    return {
      text: el.textContent.slice(0, 20),
      titleW: Math.round(r.width),
      headMainChildren: [...el.closest('.sg-head-main').children].map(c => `${c.tagName}.${(c.className||'').toString().slice(0,30)} w=${Math.round(c.getBoundingClientRect().width)}`),
      headChildren: [...head.children].map(c => `${c.tagName}.${(c.className||'').toString().slice(0,30)} w=${Math.round(c.getBoundingClientRect().width)} x=${Math.round(c.getBoundingClientRect().x)}`),
      vars: (() => {
        const c = getComputedStyle(el);
        const hits = [];
        for (const sheet of document.styleSheets) {
          let rules; try { rules = sheet.cssRules; } catch { continue; }
          const walk = (list) => {
            for (const r of list) {
              if (r.cssRules) { walk(r.cssRules); continue; }
              if (r.selectorText && /sg-title|sg-head|schedule-day/.test(r.selectorText) && /font-size/.test(r.cssText)) {
                hits.push({ sel: r.selectorText.slice(0, 80), fs: r.style.fontSize, parentRule: r.parentRule ? String(r.parentRule.conditionText || r.parentRule.cssText).slice(0, 60) : '' });
              }
            }
          };
          walk(rules);
        }
        return { fs: c.fontSize, rootFs: getComputedStyle(document.documentElement).fontSize, hits: hits.slice(0, 12) };
      })(),
    };
  });
  return info = t;
});
const el = await page.locator('.sg-title').first();
await el.screenshot({ path: '/tmp/shots/_title-el.png' });
const head = await page.locator('.sg-head').first();
await head.screenshot({ path: '/tmp/shots/_head-el.png' });
console.log(JSON.stringify(info, null, 1));
await browser.close();
