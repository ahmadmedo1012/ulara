/**
 * D09 (r379) — computed-style diagnosis for one flagged element:
 * which rule wins on the box? Dump computed min/block sizes and the
 * matched media queries for the first .btn.sm on a route.
 */
import { chromium } from 'playwright';
import { installMockApi, seedSession } from '../../../../frontend/tests/e2e/fixtures/mock-transport.ts';
import { ROLE_USERS } from '../../../../frontend/tests/e2e/fixtures/api-fixtures.ts';

const base = 'http://127.0.0.1:4173';
const route = process.argv[2] ?? '/__design';
const role = (process.argv[3] ?? 'guest') as keyof typeof ROLE_USERS | 'guest';
const selector = process.argv[4] ?? '.btn.sm';

const browser = await chromium.launch({ channel: 'chrome' });
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, locale: 'ar-LY' });
const user = role === 'guest' ? null : ROLE_USERS[role];
const selectedInstitution = role === 'ADMIN';
await installMockApi(ctx, { sessionUser: user as never, selectedInstitution });
await seedSession(ctx, user as never, { theme: 'light', selectedInstitution });
const page = await ctx.newPage();
await page.goto(`${base}${route}`, { waitUntil: 'networkidle', timeout: 30_000 });
await page.waitForTimeout(600);
const dump = await page.evaluate((sel: string) => {
  const els = Array.from(document.querySelectorAll(sel)).slice(0, 4);
  return els.map((el) => {
    const cs = getComputedStyle(el);
    const r = el.getBoundingClientRect();
    return {
      text: (el.textContent || '').trim().slice(0, 24),
      rect: `${Math.round(r.width)}x${Math.round(r.height)}`,
      blockSize: cs.blockSize, minBlockSize: cs.minBlockSize, maxBlockSize: cs.maxBlockSize,
      height: cs.height, minHeight: cs.minHeight,
      paddingInline: cs.paddingInline, paddingBlock: cs.paddingBlock,
      display: cs.display, boxSizing: cs.boxSizing, fontSize: cs.fontSize,
    };
  });
}, selector);
console.log(JSON.stringify(dump, null, 1));
await browser.close();
