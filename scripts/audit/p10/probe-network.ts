/** P10 slow-network lab, not field Web Vitals. Run on a loopback production build. */
import type { Browser } from 'playwright';
import { BASE, assertServerUp, launchBrowser, newSeededContext, writeCatalog, type Role } from '../p4/probe-shared';
import { OFFERING_ID, LECTURE_ID } from '../../../frontend/tests/e2e/fixtures/api-fixtures';

const plan: ReadonlyArray<{ route: string; role: Role; selector: string }> = [
  { route: '/', role: 'PUBLIC', selector: '[data-terminal-hero-title][data-active="true"]' },
  { route: '/auth', role: 'PUBLIC', selector: 'h1.auth-form-title' },
  { route: '/auth/register', role: 'PUBLIC', selector: 'h1.auth-form-title' },
  { route: '/student/dashboard', role: 'STUDENT', selector: 'main h1' },
  { route: '/student/courses', role: 'STUDENT', selector: 'h1.pf-page-title' },
  { route: `/student/courses/${OFFERING_ID}`, role: 'STUDENT', selector: 'main h1' },
  { route: `/student/lectures/${LECTURE_ID}`, role: 'STUDENT', selector: '.lecture-meta-title' },
  { route: '/teacher/dashboard', role: 'TEACHER', selector: 'main h1' },
  { route: '/teacher/schedule', role: 'TEACHER', selector: 'main h1' },
  { route: '/admin/dashboard', role: 'ADMIN', selector: 'main h1' },
  { route: '/quality/dashboard', role: 'QUALITY', selector: 'main h1' },
  { route: '/owner/dashboard', role: 'OWNER', selector: 'main h1' },
];
const network = { offline: false, latency: 400, downloadThroughput: 400 * 1024 / 8, uploadThroughput: 100 * 1024 / 8 };
const cpuRate = 4;

async function sample(browser: Browser, { route, role, selector }: (typeof plan)[number]) {
  const ctx = await newSeededContext(browser, { role, width: 390 });
  try {
    const origin = new URL(BASE).origin;
    await ctx.route((url) => url.origin !== origin && /^https?:$/.test(url.protocol), (r) => r.abort());
    const page = await ctx.newPage();
    const cdp = await ctx.newCDPSession(page);
    await cdp.send('Network.enable');
    await cdp.send('Network.emulateNetworkConditions', network);
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: cpuRate });
    await page.addInitScript(() => {
      type Metric = { start: number; value: number; interactionId?: number; name: string; target?: string; recentInput?: boolean };
      const entries: Record<string, Metric[]> = {};
      const observers: PerformanceObserver[] = [];
      const record = (type: string, samples: PerformanceEntry[]) => {
        for (const base of samples) {
          const e = base as PerformanceEntry & { element?: Element; value?: number; hadRecentInput?: boolean; interactionId?: number };
          entries[type]?.push({ start: e.startTime, value: e.value ?? e.duration, interactionId: e.interactionId, name: e.name,
            target: e.element?.tagName, recentInput: e.hadRecentInput });
        }
      };
      for (const type of ['largest-contentful-paint', 'layout-shift', 'longtask', 'event']) {
        if (!PerformanceObserver.supportedEntryTypes.includes(type)) continue;
        entries[type] = [];
        const observer = new PerformanceObserver((list) => record(type, list.getEntries()));
        observer.observe({ type, buffered: true, ...(type === 'event' ? { durationThreshold: 16 } : {}) });
        observers.push(observer);
      }
      Object.assign(window, { p10Metrics: () => {
        Object.keys(entries).forEach((type, i) => record(type, observers[i]!.takeRecords()));
        return entries;
      } });
    });
    const errors: string[] = [];
    const missingFixtures: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
    page.on('response', (r) => { if (r.status() === 501) missingFixtures.push(new URL(r.url()).pathname); });
    const started = Date.now();
    const res = await page.goto(BASE + route, { waitUntil: 'commit', timeout: 30000 });
    const heading = page.locator(selector).first();
    const reached = await page.waitForFunction((sel) => {
      const el = document.querySelector(sel);
      if (!el) return false;
      const rect = el.getBoundingClientRect();
      const style = getComputedStyle(el);
      if (rect.height < 5 || rect.width < 5 || style.visibility === 'hidden' || Number(style.opacity) < .8) return false;
      // Same hit-test visibility rule as P4, including the noninteractive hero.
      const saved = el.getAttribute('style');
      const transparent = style.pointerEvents === 'none';
      if (transparent && el instanceof HTMLElement) el.style.setProperty('pointer-events', 'auto', 'important');
      try {
        const point = document.elementFromPoint(rect.left + rect.width / 2, rect.top + rect.height / 2);
        return !!point && el.contains(point) &&
          !point.closest('.ula-boot-plate:not(.is-done), .mdk-splash, [data-fullscreen-layer="splash"]');
      } finally {
        if (transparent) {
          if (saved === null) el.removeAttribute('style');
          else el.setAttribute('style', saved);
        }
      }
    }, selector, { timeout: 15500 }).then(() => true, () => false);
    const headingMs = reached ? Date.now() - started : null;
    await page.waitForTimeout(750);
    const cold = await page.evaluate(() => {
      const entries = (window as unknown as { p10Metrics: () => Record<string, Array<{ start: number; value: number; recentInput?: boolean }>> }).p10Metrics();
      // CLS is the maximum session window, not the sum of every shift.
      let cls = 0, first = -Infinity, last = -Infinity, sum = 0;
      for (const shift of entries['layout-shift'] ?? []) {
        if (shift.recentInput) continue;
        if (shift.start - last >= 1000 || shift.start - first >= 5000) { first = shift.start; sum = 0; }
        last = shift.start;
        sum += shift.value;
        cls = Math.max(cls, sum);
      }
      const resources = performance.getEntriesByType('resource').map((r) => {
        const e = r as PerformanceResourceTiming;
        return { path: new URL(e.name).pathname, initiator: e.initiatorType, start: e.startTime, end: e.responseEnd,
          transferBytes: e.transferSize, encodedBytes: e.encodedBodySize };
      });
      return { observedAtMs: performance.now(), lcpObservedMs: entries['largest-contentful-paint']?.at(-1)?.start ?? null, cls, entries, resources };
    });
    const finalPath = new URL(page.url()).pathname;
    const headingText = reached ? (await heading.textContent())?.trim() : null;
    let transition = null;
    if (route === '/student/courses' && reached) {
      const detailRoute = `/student/courses/${OFFERING_ID}`;
      const link = page.locator(`main a[href="${detailRoute}"]`).first();
      const t0 = Date.now();
      await link.click();
      await page.waitForURL((url) => url.pathname === detailRoute);
      await page.locator('main h1').filter({ hasText: 'مقدمة في الخوارزميات' }).first().waitFor();
      const toHeadingMs = Date.now() - t0;
      // Event Timing observations for this click only. No field INP claim.
      await page.evaluate(() => new Promise<void>((done) => requestAnimationFrame(() => requestAnimationFrame(() => done()))));
      const event = await page.evaluate(() => {
        type Timing = { name: string; interactionId?: number };
        const events = (window as unknown as { p10Metrics: () => Record<string, Timing[]> }).p10Metrics().event ?? [];
        const click = events.findLast((entry) => entry.name === 'click' && Boolean(entry.interactionId));
        return click ? events.filter((entry) => entry.interactionId === click.interactionId) : [];
      });
      transition = { route: detailRoute, clickCommandToHeadingMs: toHeadingMs, eventSamples: event };
    }
    return { route, finalPath, status: res?.status(), heading: headingText,
      headingMs, cold, transition, errors, missingFixtures };
  } finally {
    await ctx.close();
  }
}

async function main() {
  if (!['localhost', '127.0.0.1', '[::1]'].includes(new URL(BASE).hostname)) throw new Error('Use a loopback build, never production.');
  const [outDir, ...routes] = process.argv.slice(2);
  if (!outDir) throw new Error('Usage: tsx scripts/audit/p10/probe-network.ts <report-dir> [exact-route ...]');
  const selected = routes.length ? plan.filter((x) => routes.includes(x.route)) : plan;
  if (routes.some((r) => !selected.some((x) => x.route === r))) throw new Error('Unknown route; use a fixture route from the plan.');
  await assertServerUp();
  const browser = await launchBrowser();
  try {
    const cells = [];
    for (const cell of selected) {
      try {
        const result = await sample(browser, cell);
        const bad = result.headingMs === null || result.errors.length || result.missingFixtures.length || result.status !== 200;
        if (bad) process.exitCode = 1;
        console.log(cell.route, result.headingMs, result.cold.lcpObservedMs, result.cold.cls, result.errors.length, result.missingFixtures.length);
        cells.push(result);
      } catch (failure) {
        process.exitCode = 1;
        console.error(cell.route, failure);
        cells.push({ route: cell.route, probeError: String(failure) });
      }
      writeCatalog(outDir, 'p10-network.json', { base: BASE, chromium: browser.version(), network, cpuRate, mockApi: true, cells });
    }
  } finally {
    await browser.close();
  }
}

main().catch((error) => { console.error(error); process.exitCode = 2; });
