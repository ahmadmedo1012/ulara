/**
 * r380 — cross-browser smoke (Firefox / WebKit): the fixture-transport
 * routes the Chromium sweep covers, loaded in another engine at 390 and
 * 1280. Asserts per cell: page painted (non-empty #root), no page error,
 * no horizontal overflow past the viewport, document is RTL. Not a
 * pixel gate. Usage:
 *   ULARA_E2E_BASE_URL=http://localhost:4173 AUDIT_API_MOCK=1 \
 *   npx tsx scripts/audit/p4/probe-crossbrowser.ts --engine firefox [--report /tmp/x]
 */
import { firefox, webkit } from 'playwright';
import { writeFileSync } from 'node:fs';
import { BASE, assertServerUp, newSeededContext, type Role } from './probe-shared';

const engine = process.argv.includes('--engine') ? process.argv[process.argv.indexOf('--engine') + 1] : 'firefox';
const report = process.argv.includes('--report') ? process.argv[process.argv.indexOf('--report') + 1] : '/tmp/crossbrowser';
const CELLS: Array<[Role, string]> = [
  ['PUBLIC', '/'], ['PUBLIC', '/about'], ['PUBLIC', '/help'], ['PUBLIC', '/auth'],
  ['STUDENT', '/student/dashboard'], ['STUDENT', '/student/courses'], ['STUDENT', '/student/results'],
  ['TEACHER', '/teacher/dashboard'], ['TEACHER', '/teacher/attendance'],
  ['ADMIN', '/admin/dashboard'],
];
await assertServerUp();
const browser = await (engine === 'webkit' ? webkit : firefox).launch({ headless: true });
const rows: Array<Record<string, unknown>> = [];
for (const width of [390, 1280]) {
  for (const [role, route] of CELLS) {
    const ctx = await newSeededContext(browser, { role, width, theme: 'light' });
    const page = await ctx.newPage();
    const errs: string[] = [];
    page.on('pageerror', (e) => errs.push(String(e.message).slice(0, 120)));
    let ok = true; let note = '';
    try {
      await page.goto(BASE + route, { waitUntil: 'load', timeout: 20000 });
      await page.waitForTimeout(2500);
      const m = await page.evaluate(() => ({
        dir: document.documentElement.dir || getComputedStyle(document.documentElement).direction,
        rootKids: document.getElementById('root')?.children.length ?? 0,
        text: (document.body.innerText || '').trim().length,
        overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      }));
      if (m.rootKids === 0 || m.text < 20) { ok = false; note += ' blank'; }
      if (m.dir !== 'rtl') { ok = false; note += ' not-rtl'; }
      if (m.overflow > 1) { ok = false; note += ' overflow=' + m.overflow; }
    } catch (e) { ok = false; note = 'nav: ' + String(e).slice(0, 100); }
    if (errs.length) { ok = false; note += ' pageerror=' + errs[0]; }
    rows.push({ engine, width, role, route, ok, note: note.trim() });
    console.log(`[XB ${engine}] ${route} @${width} ${ok ? 'ok' : 'FAIL ' + note}`);
    await ctx.close();
  }
}
await browser.close();
writeFileSync(report + `-${engine}.json`, JSON.stringify(rows, null, 1));
const bad = rows.filter((r) => !r.ok).length;
console.log(`[XB ${engine}] ${rows.length} cells, ${bad} failing`);
process.exit(bad ? 1 : 0);
