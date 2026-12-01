#!/usr/bin/env tsx
/**
 * census.mts — r385 consistency census (L1 foundations).
 * Clusters computed styles per route×viewport×theme: font-size, line-height,
 * font-weight, border-radius, padding, margin, gap, box-shadow, color,
 * background, icon box, button height. Flags near-duplicates (≤2px apart)
 * and rare singletons. Reuses the sweep fixtures (seedSession/installMockApi).
 * Usage: npx tsx docs/redesign/r385/census.mts [--widths 390,1440]
 */
import { chromium } from 'playwright';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { installMockApi, seedSession } from '../../../frontend/tests/e2e/fixtures/mock-transport';
import { ROLE_USERS } from '../../../frontend/tests/e2e/fixtures/api-fixtures';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const OUT = resolve(ROOT, 'docs/redesign/r385/evidence');
const BASE = process.env.ULARA_E2E_BASE_URL || 'http://localhost:4173';

const ROUTES = [
  { route: '/', role: 'PUBLIC' as const },
  { route: '/student/courses', role: 'STUDENT' as const },
  { route: '/teacher/dashboard', role: 'TEACHER' as const },
  { route: '/admin/dashboard', role: 'ADMIN' as const },
  { route: '/quality/dashboard', role: 'QUALITY' as const },
  { route: '/owner/dashboard', role: 'OWNER' as const },
  { route: '/institution', role: 'ADMIN' as const },
];

const COLLECT = `(() => {
  const els = [...document.querySelectorAll('body *')].filter((el) => {
    const r = el.getBoundingClientRect();
    return r.width > 0 && r.height > 0;
  });
  const get = (el, p) => getComputedStyle(el)[p];
  const out = { fontSize: {}, lineHeight: {}, fontWeight: {}, borderRadius: {}, padding: {}, margin: {}, gap: {}, boxShadow: {}, color: {}, background: {}, iconBox: {}, buttonHeight: {} };
  const bump = (k, v) => { if (v && v !== 'none' && v !== '0px' && v !== 'normal' && v !== 'auto') out[k][v] = (out[k][v] || 0) + 1; };
  for (const el of els) {
    bump('fontSize', get(el, 'fontSize'));
    bump('lineHeight', get(el, 'lineHeight'));
    bump('fontWeight', get(el, 'fontWeight'));
    bump('borderRadius', get(el, 'borderRadius'));
    bump('padding', get(el, 'padding'));
    bump('margin', get(el, 'margin'));
    bump('gap', get(el, 'gap'));
    bump('boxShadow', get(el, 'boxShadow'));
    bump('color', get(el, 'color'));
    const bg = get(el, 'backgroundColor'); if (bg !== 'rgba(0, 0, 0, 0)') bump('background', bg);
    if (el.tagName === 'svg') { const r = el.getBoundingClientRect(); bump('iconBox', Math.round(r.width) + 'x' + Math.round(r.height)); }
    if (el.tagName === 'BUTTON' || (el.tagName === 'A' && el.closest('button'))) bump('buttonHeight', String(Math.round(el.getBoundingClientRect().height)));
  }
  return out;
})()`;

async function main() {
  const argv = process.argv.slice(2);
  const wIdx = argv.indexOf('--widths');
  const widths = wIdx >= 0 ? argv[wIdx + 1].split(',').map(Number) : [390, 1440];
  const themes: Array<'light' | 'dark'> = ['light', 'dark'];
  mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch();
  const merged: Record<string, Record<string, number>> = {};
  const perRoute: Record<string, unknown> = {};
  for (const { route, role } of ROUTES) {
    for (const width of widths) {
      for (const theme of themes) {
        const ctx = await browser.newContext({ viewport: { width, height: 900 } });
        const page = await ctx.newPage();
        await page.addInitScript(() => { try { sessionStorage.setItem('ulara-intro-skip', '1'); } catch {} });
        const user = role === 'PUBLIC' ? null : ROLE_USERS[role as keyof typeof ROLE_USERS];
        await seedSession(ctx, user, { theme, selectedInstitution: role === 'ADMIN' });
        await installMockApi(ctx, { sessionUser: user, selectedInstitution: role === 'ADMIN' });
        await page.goto(BASE + route, { waitUntil: 'domcontentloaded' });
        await page.waitForTimeout(800);
        const data = await page.evaluate(COLLECT) as Record<string, Record<string, number>>;
        perRoute[`${route}@${width}/${theme}`] = data;
        for (const [k, m] of Object.entries(data)) {
          merged[k] = merged[k] || {};
          for (const [v, n] of Object.entries(m)) merged[k][v] = (merged[k][v] || 0) + n;
        }
        await ctx.close();
      }
    }
  }
  await browser.close();
  // Near-duplicate px detection (e.g. 14 vs 15px, 12 vs 13px radius).
  const dups: string[] = [];
  for (const [k, m] of Object.entries(merged)) {
    const px = Object.keys(m).map((v) => /^([\d.]+)px$/.exec(v)?.[1]).filter(Boolean).map(Number).sort((a, b) => a - b);
    for (let i = 1; i < px.length; i++) {
      const gap = px[i] - px[i - 1];
      if (gap > 0 && gap <= 2) dups.push(`${k}: ${px[i - 1]}px vs ${px[i]}px`);
    }
  }
  const clusters: Record<string, Array<[string, number]>> = {};
  for (const [k, m] of Object.entries(merged)) clusters[k] = Object.entries(m).sort((a, b) => b[1] - a[1]).slice(0, 25);
  writeFileSync(join(OUT, 'census.json'), JSON.stringify({ generated: new Date().toISOString(), base: BASE, widths, clusters }, null, 2));
  const md = `# r385 census — ${new Date().toISOString()}\n\n## Near-duplicates (≤2px)\n${dups.slice(0, 60).join('\n') || 'none'}\n\n## Clusters (top 25 per role)\n` +
    Object.entries(clusters).map(([k, v]) => `### ${k}\n` + v.map(([val, n]) => `- ${val} ×${n}`).join('\n')).join('\n\n') + '\n';
  writeFileSync(join(OUT, 'census.md'), md);
  console.log(`[CENSUS] widths=${widths.join(',')} dups=${dups.length} → ${join(OUT, 'census.md')}`);
}

main().catch((e) => { console.error('[CENSUS] ' + (e?.message || e)); process.exit(2); });
