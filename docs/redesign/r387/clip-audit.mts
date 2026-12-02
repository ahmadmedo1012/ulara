#!/usr/bin/env tsx
/**
 * r387 lane C — clip-audit: cropping / clipping detector (desktop + phone).
 * Attach-only (like the P4 sweep): serve a production build first:
 *   (cd frontend && npx vite preview --port 4173 --strictPort)
 *   ULARA_E2E_BASE_URL=http://localhost:4173 npx tsx docs/redesign/r387/clip-audit.mts \
 *     --widths 1280,1920 --themes light,dark --sets clean,stress --out /tmp/clip
 * Flags: --widths --themes --sets clean,stress --only <substr> --lane <ROLE> --shots <n per cell> --out <dir>
 * Findings: JSON per run + ranked clip-report.md. Exit 0 always (it is a worklist); counts printed.
 * Limit (stated, not hidden): ::before/::after pseudo-element boxes have no DOM rect, so decoration that
 * lives only in a pseudo-element is measured through its host element (shadow/outline/background); a
 * pseudo-only cut needs the screenshot pass.
 */
import { chromium } from 'playwright';
import { execSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { installMockApi, seedSession, standardRoutes } from '../../../frontend/tests/e2e/fixtures/mock-transport';
import { stressRoutes } from '../../../frontend/tests/e2e/fixtures/stress-fixtures';
import { ROLE_USERS } from '../../../frontend/tests/e2e/fixtures/api-fixtures';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(HERE, '..', '..', '..');
const BASE = process.env.ULARA_E2E_BASE_URL || 'http://localhost:4173';
const argv = process.argv.slice(2);
const arg = (k: string, d: string) => { const i = argv.indexOf('--' + k); return i >= 0 ? (argv[i + 1] ?? d) : d; };
const widths = arg('widths', '1024,1180,1280,1440,1680,1920,2560').split(',').map(Number);
const themes = arg('themes', 'light,dark').split(',') as ('light' | 'dark')[];
const sets = arg('sets', 'clean,stress').split(',');
const only = arg('only', '');
const laneArg = arg('lane', '');
const shotsPerCell = Number(arg('shots', '3'));
const OUT = resolve(arg('out', '/tmp/clip-audit'));
mkdirSync(join(OUT, 'shots'), { recursive: true });
const PROBE = readFileSync(join(HERE, 'clip-audit-probe.js'), 'utf8');

function chromiumExe(): string | undefined {
  if (process.env.ULARA_E2E_EXECUTABLE) return process.env.ULARA_E2E_EXECUTABLE;
  return undefined; // playwright resolves its own installed build
}

// route plan: reuse the P4 sweep's derivation verbatim via its --list mode
const listing = execSync('npx tsx scripts/audit/p4/sweep.ts --full --list', { cwd: ROOT, encoding: 'utf8' });
const plan: { role: string; route: string }[] = [];
for (const line of listing.split('\n')) { const m = line.match(/^\s+\[(\w+)\] (\S+)/); if (m) plan.push({ role: m[1]!, route: m[2]! }); }
const routesAll = plan.filter((p) => (!only || p.route.includes(only)) && (!laneArg || p.role === laneArg));
// --skip N --take M: deterministic slice of the route list (chunked/resumable runs; merge clip-findings.json afterwards)
const skip = Number(arg('skip', '0'));
const take = Number(arg('take', '0'));
const routes = take > 0 ? routesAll.slice(skip, skip + take) : routesAll.slice(skip);
console.log(`[CLIP] ${routes.length} routes (of ${routesAll.length}, skip ${skip}) × ${widths.length} widths × ${themes.length} themes × ${sets.length} sets @ ${BASE}`);

interface F { type: string; el: string; id: string | null; detail: string; px: number; rect: number[]; low?: boolean; [k: string]: unknown }
const rows: (F & { route: string; role: string; width: number; theme: string; set: string; shot?: string })[] = [];

const browser = await chromium.launch({ executablePath: chromiumExe(), headless: true, args: ['--no-sandbox'], ignoreDefaultArgs: ['--hide-scrollbars'] });
let n = 0;
for (const set of sets) {
  for (const theme of themes) {
    for (const r of routes) {
      const user = r.role === 'PUBLIC' ? null : ROLE_USERS[r.role as keyof typeof ROLE_USERS] ?? null;
      const ctx = await browser.newContext({ viewport: { width: widths[0]!, height: 900 }, locale: 'ar-LY', timezoneId: 'UTC', colorScheme: theme, reducedMotion: 'reduce', extraHTTPHeaders: { 'Accept-Language': 'ar' } });
      await ctx.addInitScript(() => { try { sessionStorage.setItem('ulara-intro-skip', '1'); } catch { /* */ } (window as any).__name = (f: unknown) => f; });
      await seedSession(ctx, user, { theme, selectedInstitution: r.role === 'ADMIN' });
      await installMockApi(ctx, { sessionUser: user, selectedInstitution: r.role === 'ADMIN', routes: set === 'stress' ? stressRoutes() : standardRoutes() });
      const page = await ctx.newPage();
      try {
        const resp = await page.goto(BASE + r.route, { waitUntil: 'domcontentloaded', timeout: 30000 });
        if (!resp || resp.status() >= 400) throw new Error('status ' + resp?.status());
        await page.waitForLoadState('networkidle', { timeout: 12000 }).catch(() => {});
        for (const w of widths) {
          await page.setViewportSize({ width: w, height: w >= 1920 ? 1080 : 900 });
          await page.waitForTimeout(350);
          // walk the page so deferred sections render, then force reveals complete
          await page.evaluate(`(async () => { const sc = [document.scrollingElement, ...document.querySelectorAll('.content,main')].filter(Boolean); for (const s of sc) { const h = s.scrollHeight; for (let y = 0; y < h; y += 600) { s.scrollTop = y; await new Promise(r => setTimeout(r, 30)); } s.scrollTop = 0; } document.querySelectorAll('[class*="reveal"]').forEach(e => e.classList.add('in-view')); })()`);
          await page.waitForTimeout(500);
          const fs = (await page.evaluate(PROBE)) as F[];
          n++;
          const ranked = [...fs].sort((a, b) => (a.low ? 1 : 0) - (b.low ? 1 : 0) || b.px - a.px);
          let shots = 0;
          for (const f of ranked) {
            const row: (typeof rows)[number] = { ...f, route: r.route, role: r.role, width: w, theme, set };
            if (shots < shotsPerCell && !f.low && f.id) {
              try {
                const loc = page.locator(`[data-ca-id="${f.id}"]`).first();
                await loc.scrollIntoViewIfNeeded({ timeout: 1500 });
                const bb = await loc.boundingBox();
                if (bb) {
                  const pad = 60; const vp = page.viewportSize()!;
                  const clip = { x: Math.max(0, bb.x - pad), y: Math.max(0, bb.y - pad), width: Math.min(vp.width - Math.max(0, bb.x - pad), Math.min(bb.width + pad * 2, 900)), height: Math.min(vp.height - Math.max(0, bb.y - pad), Math.min(bb.height + pad * 2, 700)) };
                  const file = `${set}-${theme}-${w}-${r.route.replace(/[^\w]+/g, '_')}-${f.type}-${shots}.png`;
                  if (clip.width > 4 && clip.height > 4) { await page.screenshot({ path: join(OUT, 'shots', file), clip }); row.shot = 'shots/' + file; shots++; }
                }
              } catch { /* element moved; finding stays */ }
            }
            rows.push(row);
          }
        }
      } catch (e) { rows.push({ type: 'NAV_ERROR', el: '-', id: null, detail: String((e as Error).message).slice(0, 120), px: 999, rect: [], route: r.route, role: r.role, width: 0, theme, set }); }
      try { await ctx.close(); } catch { /* browser gone */ }
    }
  }
}
await browser.close();

// aggregate
const key = (x: (typeof rows)[number]) => `${x.type}|${x.route}|${x.el}|${x.detail.replace(/[\d.]+/g, '#')}`;
const groups = new Map<string, { f: (typeof rows)[number]; cells: string[]; max: number }>();
for (const x of rows) { const k = key(x); const g = groups.get(k); const cell = `${x.set}/${x.theme}/${x.width}`; if (g) { g.cells.push(cell); g.max = Math.max(g.max, x.px); } else groups.set(k, { f: x, cells: [cell], max: x.px }); }
const list = [...groups.values()].sort((a, b) => (a.f.low ? 1 : 0) - (b.f.low ? 1 : 0) || b.max - a.max);
writeFileSync(join(OUT, 'clip-findings.json'), JSON.stringify(rows, null, 1));
const byType: Record<string, number> = {}; for (const g of list) byType[g.f.type] = (byType[g.f.type] ?? 0) + 1;
let md = `# clip-audit report\n\ncells measured: ${n}; raw findings: ${rows.length}; unique: ${list.length}\n\nby type: ${JSON.stringify(byType)}\n\n| # | type | route | element | max px | cells | detail | shot |\n|---|---|---|---|---|---|---|---|\n`;
list.slice(0, 400).forEach((g, i) => { md += `| ${i + 1} | ${g.f.type}${g.f.low ? ' (low)' : ''} | ${g.f.route} | ${g.f.el} | ${g.max} | ${g.cells.length} (${g.cells.slice(0, 3).join(', ')}) | ${g.f.detail.replace(/\|/g, '/')} | ${g.f.shot ?? ''} |\n`; });
writeFileSync(join(OUT, 'clip-report.md'), md);
console.log(`[CLIP] cells=${n} unique findings=${list.length} byType=${JSON.stringify(byType)} -> ${OUT}/clip-report.md`);
