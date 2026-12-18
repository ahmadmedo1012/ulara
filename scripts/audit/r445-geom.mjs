#!/usr/bin/env node
/** r445-geom — one-off geometry dump for flagged bar/text pairs (settings, student-dashboard @390) + thead clip anatomy. */
import { chromium } from 'playwright';
import { resolve } from 'node:path';

const REPO = resolve(import.meta.dirname, '../..');
const { installMockApi, seedSession } = await import(
  resolve(REPO, 'frontend/tests/e2e/fixtures/mock-transport.ts')
);
const { STUDENT_USER } = await import(
  resolve(REPO, 'frontend/tests/e2e/fixtures/api-fixtures.ts')
);

const browser = await chromium.launch();
const BASE = 'http://127.0.0.1:4173';

async function probe(url, picks) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, locale: 'ar-LY', colorScheme: 'light', hasTouch: true, isMobile: true });
  await installMockApi(ctx, { sessionUser: STUDENT_USER });
  await seedSession(ctx, STUDENT_USER, { theme: 'light' });
  const page = await ctx.newPage();
  await page.goto(BASE + url, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(2200); // past the splash (min visible 1050 + exit 240)
  const geo = await page.evaluate((sels) => {
    const rect = (el) => { const r = el.getBoundingClientRect(); return { top: Math.round(r.top), bottom: Math.round(r.bottom), left: Math.round(r.left), right: Math.round(r.right), h: Math.round(r.height) }; };
    const nav = document.querySelector('nav.bottom-nav');
    const navInfo = nav ? { cls: nav.className, pos: getComputedStyle(nav).position, vis: getComputedStyle(nav).visibility, rect: rect(nav) } : null;
    const content = document.querySelector('.content');
    const targets = sels.map((s) => { const el = document.querySelector(s); return el ? { sel: s, rect: rect(el) } : { sel: s, rect: null }; });
    const theads = [...document.querySelectorAll('thead')].map((t) => ({
      cls: t.className, pos: getComputedStyle(t).position, overflow: getComputedStyle(t).overflow,
      scrollH: t.scrollHeight, clientH: t.clientHeight, rect: rect(t),
      cells: [...t.querySelectorAll('th')].slice(0, 4).map((th) => ({ text: th.textContent.trim().slice(0, 20), rect: rect(th), scrollH: th.scrollHeight, clientH: th.clientHeight })),
    }));
    return { navInfo, contentScrollTop: content ? content.scrollTop : null, contentH: content ? content.clientHeight : null, targets, theads };
  }, picks);
  console.log('=== ' + url + ' ===');
  console.log(JSON.stringify(geo, null, 1));
  await ctx.close();
}

await probe('/settings', ['.sg-title', '.sg-desc', 'header.sg-head', '.content-inner', 'main']);
await probe('/student/dashboard', ['.dash-resume-eyebrow', '.dash-resume-course-name', '.dash-resume-card', 'main']);
await probe('/student/courses', ['thead', '.sg-title']);
await browser.close();