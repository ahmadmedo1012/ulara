/**
 * r380 — forced-colors (Windows High Contrast) probe. Emulates
 * `forced-colors: active` and, per route, asserts:
 *   1. the first 12 Tab stops each show a focus indicator that survives
 *      forced colors (computed outline-style != none and width > 0 —
 *      box-shadow rings are dropped by the UA in this mode);
 *   2. no visible button/link/input is left without any boundary or label
 *      (no control text, assigned native label, or explicit label) —
 *      an invisible control.
 * Usage: ULARA_E2E_BASE_URL=http://localhost:4173 AUDIT_API_MOCK=1 \
 *        npx tsx scripts/audit/p4/probe-forced-colors.ts [--report /tmp/x]
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { BASE, assertServerUp, launchBrowser, newSeededContext, type Role } from './probe-shared';

const reportDir = process.argv.includes('--report') ? process.argv[process.argv.indexOf('--report') + 1] : '/tmp';
const CELLS: Array<[Role, string]> = [
  ['PUBLIC', '/'], ['PUBLIC', '/auth'], ['STUDENT', '/student/dashboard'],
  ['STUDENT', '/student/courses'], ['TEACHER', '/teacher/dashboard'], ['ADMIN', '/admin/dashboard'],
];
await assertServerUp();
const browser = await launchBrowser();
const rows: Array<Record<string, unknown>> = [];
for (const [role, route] of CELLS) {
  const ctx = await newSeededContext(browser, { role, width: 1280, theme: 'light' });
  const page = await ctx.newPage();
  await page.emulateMedia({ forcedColors: 'active' });
  const response = await page.goto(BASE + route, { waitUntil: 'load', timeout: 20000 }).catch(() => null);
  const status = response?.status() ?? null;
  if (!response?.ok()) {
    const navigationError = status === null ? 'No document response' : `HTTP ${status}`;
    rows.push({ role, route, status, navigationError, forced: null, stops: 0, noRing: [], invisible: [], ok: false });
    console.log(`[FC] ${route} ${navigationError} FAIL`);
    await ctx.close();
    continue;
  }
  await page.waitForTimeout(2000);
  const forced = await page.evaluate(() => matchMedia('(forced-colors: active)').matches);
  const noRing: string[] = [];
  let stops = 0;
  for (let i = 0; i < 12; i++) {
    await page.keyboard.press('Tab');
    const r = await page.evaluate(() => {
      const e = document.activeElement as HTMLElement | null;
      if (!e || e === document.body) return null;
      const c = getComputedStyle(e);
      return { tag: e.tagName.toLowerCase() + (e.className ? '.' + String(e.className).split(' ')[0] : ''), style: c.outlineStyle, w: parseFloat(c.outlineWidth) };
    });
    if (!r) continue;
    stops++;
    if (r.style === 'none' || r.w <= 0) noRing.push(r.tag);
  }
  const invisible = await page.evaluate(() => {
    const out: string[] = [];
    document.querySelectorAll('button, a[href], input, select, textarea').forEach((el) => {
      const h = el as HTMLElement; const r = h.getBoundingClientRect();
      if (r.width === 0 || r.height === 0 || getComputedStyle(h).visibility === 'hidden') return;
      // Native labels include both wrapping <label> and label[for]
      // associations. A visually named field need not repeat its name in ARIA.
      const nativeLabel = h instanceof HTMLInputElement || h instanceof HTMLTextAreaElement || h instanceof HTMLSelectElement
        ? Array.from(h.labels ?? []).some(label => Boolean(label.textContent?.trim()))
        : false;
      const named = nativeLabel || (h.textContent || '').trim() || h.getAttribute('aria-label') || h.getAttribute('title') || h.getAttribute('placeholder') || h.getAttribute('aria-labelledby') || (h.querySelector('svg, img') ? 'x' : '');
      if (!named) out.push(h.outerHTML.slice(0, 140));
    });
    return out.slice(0, 5);
  });
  const ok = forced && noRing.length === 0 && invisible.length === 0 && stops > 0;
  rows.push({ role, route, status, forced, stops, noRing, invisible, ok });
  console.log(`[FC] ${route} forced=${forced} stops=${stops} noRing=${noRing.join(',') || '-'} unnamed=${invisible.join(',') || '-'} ${ok ? 'ok' : 'FAIL'}`);
  await ctx.close();
}
await browser.close();
mkdirSync(reportDir, { recursive: true });
writeFileSync(reportDir + '/forced-colors.json', JSON.stringify(rows, null, 1));
const bad = rows.filter((r) => !r.ok).length;
console.log(`[FC] ${rows.length} routes, ${bad} failing`);
process.exit(bad ? 1 : 0);
