/** lane3-probe.mjs — computed-style ground truth for the remaining families.
 *  For a list of (route, selector) pairs, dump the computed color /
 *  background / border-radius / font of the first match so off-contract
 *  paint sources can be traced. */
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

const PROBES = [
  ['/student/messages', [
    '.msg-day-group', '.list-row', '.list-row .btn', '.r319s-chip--new',
    '.r319s-count', '.section-bar', '.r319s-bar', '.page-header',
  ]],
  ['/community', [
    '.r321c-page', '.tabs', '.tab-btn', '.tab-btn[aria-selected="true"]',
    '.cp-sec', '.cp-clamp2', '.sg-kpi-value', '.sg-kpi', '.pf-page', '.btn.accent',
  ]],
  ['/competitions', [
    '.r321c-page', '.comp-card', '.comp-modal-head', '.sg-kpi-value', '.badge',
  ]],
  ['/student/alerts', [
    '.np-row', '.np-well', '.sg-flag[data-tone="signal"]', '.sg-kpi-value',
    '.sg-section', '.r305p-alerts',
  ]],
  ['/achievements', [
    '.achv-card', '.achv-grid', '.tabs', '.tab-btn[aria-selected="true"]', '.chip',
  ]],
  ['/student/profile', ['.pf-page', '.form-field input', '.btn.primary', '.avatar-lg']],
];

const props = ['color', 'backgroundColor', 'borderTopLeftRadius', 'fontSize', 'fontWeight', 'borderTopColor'];

const browser = await chromium.launch();
for (const [path, selectors] of PROBES) {
  for (const theme of ['light', 'dark']) {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, locale: 'ar-LY', timezoneId: 'UTC', reducedMotion: 'reduce' });
    try {
      await ctx.addInitScript(() => {
        try { sessionStorage.setItem('ulara-intro-skip', '1'); } catch {}
        try { Object.defineProperty(Navigator.prototype, 'hardwareConcurrency', { configurable: true, get: () => 8 }); } catch {}
      });
      await seedSession(ctx, STUDENT_USER, { theme });
      await installMockApi(ctx, { sessionUser: STUDENT_USER });
      const page = await ctx.newPage();
      try {
        await page.goto(BASE + path, { waitUntil: 'networkidle', timeout: 25000 });
        await page.waitForTimeout(350);
        console.log(`\n===== ${path} [${theme}] =====`);
        for (const sel of selectors) {
          const found = await page.evaluate(({ sel, props }) => {
            const el = document.querySelector(sel);
            if (!el) return null;
            const cs = getComputedStyle(el);
            const out = {};
            for (const p of props) out[p] = cs.getPropertyValue(p);
            out._text = (el.textContent || '').trim().slice(0, 30);
            return out;
          }, { sel, props });
          if (found) {
            console.log(`  ${sel} :: ${found._text}`);
            console.log(`     color=${found.color} bg=${found.backgroundColor} r=${found.borderTopLeftRadius} fs=${found.fontSize} fw=${found.fontWeight} bd=${found.borderTopColor}`);
          } else {
            console.log(`  ${sel} :: NOT FOUND`);
          }
        }
      } catch (e) { console.log(`ERR ${path} ${theme}: ${String(e).split('\n')[0]}`); }
    } finally { await ctx.close(); }
  }
}
await browser.close();
console.log('\nDONE');
