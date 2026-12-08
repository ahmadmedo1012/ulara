/** lane3-ruletrace.mjs — CDP CSS.getMatchedStylesForNode to find WHICH
 *  stylesheet/rule wins the paint for a given (route, selector, property). */
import { chromium } from '@playwright/test';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { tsImport } from 'tsx/esm/api';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(HERE, '../..');
const mod = await tsImport(new URL(`file://${resolve(ROOT, 'frontend/tests/e2e/fixtures/mock-transport.ts')}`).href, import.meta.url);
const { installMockApi, seedSession } = mod;

const BASE = 'http://localhost:5173';
const STUDENT_USER = { id: 'usr_e2e_student', email: 'student@zu.edu.ly', firstName: 'أحمد', lastName: 'المبروك', role: 'STUDENT', avatarColor: '#2563eb', avatarInitials: 'أم', scopeFacultyId: null };

const TRACES = [
  ['/student/messages', '.list-row', 'color'],
  ['/student/messages', '.page-header', 'color'],
  ['/community', '.r321c-page', 'color'],
  ['/competitions', '.badge', 'color'],
  ['/competitions', '.badge', 'background-color'],
];

const browser = await chromium.launch();
for (const [path, sel, prop] of TRACES) {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, locale: 'ar-LY', timezoneId: 'UTC', reducedMotion: 'reduce' });
  try {
    await ctx.addInitScript(() => {
      try { sessionStorage.setItem('ulara-intro-skip', '1'); } catch {}
      try { Object.defineProperty(Navigator.prototype, 'hardwareConcurrency', { configurable: true, get: () => 8 }); } catch {}
    });
    await seedSession(ctx, STUDENT_USER, { theme: 'light' });
    await installMockApi(ctx, { sessionUser: STUDENT_USER });
    const page = await ctx.newPage();
    try {
      await page.goto(BASE + path, { waitUntil: 'networkidle', timeout: 25000 });
      await page.waitForTimeout(300);
      const cdp = await ctx.newCDPSession(page);
      await cdp.send('DOM.enable');
      await cdp.send('CSS.enable');
      const { root } = await cdp.send('DOM.getDocument');
      const { nodeId } = await cdp.send('DOM.querySelector', { nodeId: root.nodeId, selector: sel });
      if (!nodeId) { console.log(`${path} ${sel}: NOT FOUND`); continue; }
      const styles = await cdp.send('CSS.getMatchedStylesForNode', { nodeId });
      const cs = await page.evaluate((s) => getComputedStyle(document.querySelector(s)).color, sel);
      console.log(`\n### ${path} ${sel} ${prop} → computed ${cs}`);
      for (const m of styles.matchedCSSRules.reverse()) {
        const r = m.rule;
        if (r.origin !== 'regular') continue;
        const dec = (r.style.cssProperties || []).find((p) => p.name === prop && p.parsedOk !== false && !p.implicit);
        if (!dec) continue;
        console.log(`   WINNER-ORDER: ${r.selectorList.text.slice(0, 60)} { ${prop}: ${dec.value} } @ ${r.style.sheetId ? '' : ''}${(styles.styleSheetDetails?.length ? '' : '')}${JSON.stringify(r.style.range)}`);
      }
    } catch (e) { console.log(`ERR ${path}: ${String(e).split('\n')[0]}`); }
  } finally { await ctx.close(); }
}
await browser.close();
console.log('\nDONE');
