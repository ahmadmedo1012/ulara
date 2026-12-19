import { chromium } from 'playwright';
import { resolve } from 'node:path';
const REPO = resolve(import.meta.dirname, '../..');
const { installMockApi, seedSession } = await import(resolve(REPO, 'frontend/tests/e2e/fixtures/mock-transport.ts'));
const { STUDENT_USER } = await import(resolve(REPO, 'frontend/tests/e2e/fixtures/api-fixtures.ts'));
const browser = await chromium.launch();
const context = await browser.newContext({
  viewport: { width: 390, height: 844 }, locale: 'ar-LY', colorScheme: 'light',
  hasTouch: true, isMobile: true, deviceScaleFactor: 2,
});
await installMockApi(context, { sessionUser: STUDENT_USER });
await seedSession(context, STUDENT_USER, { theme: 'light' });
const page = await context.newPage();
await page.goto('http://127.0.0.1:4173/student/dashboard', { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(1600);
const info = await page.evaluate(() => {
  const el = document.querySelector('.topbar-fsm-trigger');
  if (!el) return { found: false };
  const r = el.getBoundingClientRect();
  const cs = getComputedStyle(el);
  const top = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
  const splash = document.querySelector('.mdk-splash');
  const scs = splash ? getComputedStyle(splash) : null;
  return {
    found: true,
    rect: { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) },
    display: cs.display, visibility: cs.visibility, opacity: cs.opacity, pointerEvents: cs.pointerEvents,
    topAtCenter: top ? `${top.tagName.toLowerCase()}.${typeof top.className === 'string' ? top.className : ''}` : null,
    splash: splash ? { opacity: scs.opacity, pointerEvents: scs.pointerEvents, zIndex: scs.zIndex, dataExiting: splash.getAttribute('data-exiting') } : null,
  };
});
console.log('fsm trigger @390:', JSON.stringify(info));
await page.goto('http://127.0.0.1:4173/__design', { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(1200);
const btn = page.getByRole('button', { name: 'نجاح' }).first();
const cnt = await btn.count();
console.log('toast buttons found:', cnt);
if (cnt) { await btn.scrollIntoViewIfNeeded(); await btn.click(); }
await page.waitForTimeout(500);
const toastHtml = await page.evaluate(() => {
  const stack = document.querySelector('.toast-stack');
  const cards = document.querySelectorAll('.toast');
  return {
    stackExists: !!stack, stackClass: stack?.className ?? null,
    cardCount: cards.length, firstCardClass: cards[0]?.className ?? null,
    stackHTML: stack ? stack.outerHTML.slice(0, 400) : null,
  };
});
console.log('toast:', JSON.stringify(toastHtml));
await browser.close();