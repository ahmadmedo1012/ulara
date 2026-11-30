/**
 * Does a CSS transform (or zoom) shrink a target's BORDER BOX below its
 * computed box? Measures rect vs offsetWidth and reports the transform
 * chain on the element + ancestors.
 */
import { chromium } from 'playwright';
import { installMockApi, seedSession } from '../../../../frontend/tests/e2e/fixtures/mock-transport.ts';
import { ROLE_USERS } from '../../../../frontend/tests/e2e/fixtures/api-fixtures.ts';

const base = 'http://127.0.0.1:4173';
const route = process.argv[2] ?? '/student/courses/1';
const role = (process.argv[3] ?? 'STUDENT') as keyof typeof ROLE_USERS;

const browser = await chromium.launch({ channel: 'chrome' });
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, locale: 'ar-LY' });
const user = ROLE_USERS[role];
const selectedInstitution = role === 'ADMIN';
await installMockApi(ctx, { sessionUser: user as never, selectedInstitution });
await seedSession(ctx, user as never, { theme: 'light', selectedInstitution });
const page = await ctx.newPage();
await page.goto(`${base}${route}`, { waitUntil: 'networkidle', timeout: 30_000 });
await page.waitForTimeout(1200);
const JS = `(function () {
  var el = document.querySelector('.btn.primary.sm');
  if (!el) return [{ miss: 1 }];
  var r = el.getBoundingClientRect();
  var cs = getComputedStyle(el);
  var chain = [];
  var node = el;
  while (node && node !== document.body) {
    var c = getComputedStyle(node);
    if (c.transform !== 'none' || c.zoom !== '1' || c.scale !== '1') {
      chain.push({ tag: node.tagName, cls: (node.className || '').toString().slice(0, 60), transform: c.transform, zoom: c.zoom, scale: c.scale });
    }
    node = node.parentElement;
  }
  return [{ text: (el.textContent || '').trim().slice(0, 30), rect: [Math.round(r.width), Math.round(r.height)], offset: [el.offsetWidth, el.offsetHeight], blockSize: cs.blockSize, zoom: cs.zoom, chain: chain }];
})()`;
const out = (await page.evaluate(JS)) as unknown;
console.log(JSON.stringify(out, null, 1));
await browser.close();
