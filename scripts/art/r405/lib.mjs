/**
 * r405 lib — the shared boot for the PUBLIC capture tools
 * (ember-public · Agent 2). Mirrors the r404 lib but for the guest
 * surface: no session is seeded (public routes), the mock transport
 * still answers the public GETs (colleges family), the theme is
 * forced pre-paint via the same zustand-persist seed the e2e
 * harness uses, and the clock is frozen for stable dates.
 */
import { chromium } from '@playwright/test';

const FIX = '../../../frontend/tests/e2e/fixtures';
const { installMockApi, seedSession } = await import(`${FIX}/mock-transport.ts`);
const { ROLE_USERS, FIXED_NOW_ISO } = await import(`${FIX}/api-fixtures.ts`);

export { FIXED_NOW_ISO };

export async function launch() {
  return chromium.launch();
}

/** Boot a GUEST context (or a seeded role when `role` is given) for
 *  one theme/viewport. The mock API answers the public colleges GETs. */
export async function boot(browser, {
  baseURL = 'http://localhost:5173',
  role = null,           // null = guest; 'STUDENT' seeds a student
  theme = 'light',
  viewport = { width: 1440, height: 900 },
} = {}) {
  const context = await browser.newContext({
    baseURL,
    viewport,
    timezoneId: 'UTC',
    colorScheme: theme === 'dark' ? 'dark' : 'light',
  });
  await context.addInitScript(() => {
    try {
      sessionStorage.setItem('ulara-intro-skip', '1');
      try {
        Object.defineProperty(Navigator.prototype, 'hardwareConcurrency', {
          configurable: true,
          get: () => 8,
        });
      } catch { /* non-configurable engine */ }
    } catch { /* storage denied */ }
  });
  const user = role ? ROLE_USERS[role] : null;
  await seedSession(context, user, { theme });
  await installMockApi(context, { sessionUser: user });
  const page = await context.newPage();
  await page.clock.setFixedTime(FIXED_NOW_ISO);
  return { context, page, user };
}

/** Collect page errors + console errors (noise-filtered). */
export function listenErrors(page) {
  const errors = [];
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
  page.on('console', (m) => {
    if (m.type() !== 'error') return;
    const text = m.text();
    if (/favicon|sourcemap|Failed to load resource.*(favicon|map)/i.test(text)) return;
    errors.push(`console: ${text}`);
  });
  return errors;
}

/** The settle contract: content visible → fonts → 2×rAF → grace. */
export async function settle(page, { timeout = 20000, extra = 700 } = {}) {
  await page
    .locator('h1, .content-inner, main')
    .first()
    .waitFor({ state: 'visible', timeout })
    .catch(() => undefined);
  await page.evaluate(() =>
    document.fonts.ready.then(
      () =>
        new Promise((resolve) =>
          requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
        ),
    ),
  );
  if (extra > 0) await page.waitForTimeout(extra);
}

/** Wake the page so content-visibility sections and the reveal engines
 *  arm before capture — the PUBLIC pages scroll the WINDOW, the authed
 *  AppShell pages scroll the INNER `.content` container (r404's own
 *  law). Returns the scroller geometry when an inner scroller exists. */
export async function wake(page) {
  return page.evaluate(async () => {
    const inner = document.querySelector('.content');
    if (inner && inner.scrollHeight > inner.clientHeight + 2) {
      inner.scrollTop = inner.scrollHeight;
      await new Promise((r) => setTimeout(r, 350));
      inner.scrollTop = 0;
      await new Promise((r) => setTimeout(r, 250));
      return { scroller: 'content', sh: inner.scrollHeight, ch: inner.clientHeight };
    }
    const el = document.scrollingElement || document.documentElement;
    el.scrollTop = el.scrollHeight;
    await new Promise((r) => setTimeout(r, 350));
    el.scrollTop = 0;
    await new Promise((r) => setTimeout(r, 250));
    return { scroller: 'window', sh: el.scrollHeight, ch: el.clientHeight };
  });
}

/** Capture a full scroll surface: fullPage when the WINDOW scrolls,
 *  the r404 stitch (part-per-screen + canvas join) when `.content`
 *  scrolls — Playwright's fullPage only grows the document, never the
 *  inner container. */
export async function capture(page, file) {
  const geo = await wake(page);
  if (geo.scroller === 'content' && geo.sh > geo.ch + 40) {
    const n = Math.min(Math.ceil(geo.sh / geo.ch), 8);
    const parts = [];
    for (let i = 0; i < n; i++) {
      await page.evaluate((y) => {
        const el = document.querySelector('.content');
        if (el) el.scrollTop = y;
      }, i * geo.ch);
      await page.waitForTimeout(160);
      parts.push(await page.screenshot({ animations: 'disabled', timeout: 15000 }));
    }
    await page.evaluate(() => {
      const el = document.querySelector('.content');
      if (el) el.scrollTop = 0;
    });
    const b64 = await page.evaluate(async (b64s) => {
      const load = (src) => new Promise((resolve, reject) => {
        const img = new Image();
        img.onload = () => resolve(img);
        img.onerror = () => reject(new Error('decode'));
        img.src = `data:image/png;base64,${src}`;
      });
      const imgs = await Promise.all(b64s.map(load));
      const w = imgs[0].naturalWidth;
      const c = document.createElement('canvas');
      c.width = w;
      c.height = imgs[0].naturalHeight * imgs.length;
      const x = c.getContext('2d');
      imgs.forEach((img, i) => x.drawImage(img, 0, i * img.naturalHeight));
      return c.toDataURL('image/png').split(',')[1];
    }, parts.map((b) => b.toString('base64')));
    const { writeFile } = await import('node:fs/promises');
    await writeFile(file, Buffer.from(b64, 'base64'));
    return;
  }
  await page.screenshot({ path: file, fullPage: true, animations: 'disabled', timeout: 20000 });
}
