#!/usr/bin/env tsx
/**
 * r394 W1(b) — seam-audit: every section boundary must join smoothly.
 *
 * For every top-level section boundary of the landing sheet and the
 * sectioned guest pages (and the footer join), the probe parks the
 * viewport with the boundary mid-screen (what the user sees scrolling
 * through the join), then reads the rendered pixels in-browser via a
 * canvas: 5 x-positions × a vertical strip (8 px above → 8 px below the
 * boundary line). Two metrics per x:
 *   · ΔE (OKLab euclidean — the same warm/cool distance as OKLCH ΔE,
 *     no colour-space deps) between the row 8 px above and 8 px below;
 *   · the max single-row step inside the strip (a smooth gradient has
 *     small per-row steps; a hard cut is one big step).
 *
 * Budget (justified from the r392 swell recipe — never loosened later):
 * both neighbours of a join open/close on var(--bg) with ≤ 46% tint at
 * mid-band, so at the edge the two grounds ARE the same paper. Budgets:
 *   ΔE ≤ 2.0 for paper-to-paper joins (imperceptible < ~2),
 *   ΔE ≤ 6.0 for a designed night bridge (the CTA/splash joins, where a
 *   gradient bridge carries the crossing),
 *   max row step ≤ 3.0 (no hard cut anywhere).
 * Attach-only:
 *   (cd frontend && npx vite preview --port 4173 --strictPort &)
 *   ULARA_E2E_BASE_URL=http://localhost:4173 npx tsx docs/redesign/r394/seam-audit.mts --out /tmp/seam
 * Exit 0 always (a worklist); JSON + report.md written.
 */
import { chromium } from 'playwright';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { installMockApi, seedSession, standardRoutes } from '../../../frontend/tests/e2e/fixtures/mock-transport';

const BASE = process.env.ULARA_E2E_BASE_URL || 'http://localhost:4173';
const argv = process.argv.slice(2);
const arg = (k: string, d: string) => { const i = argv.indexOf('--' + k); return i >= 0 ? (argv[i + 1] ?? d) : d; };
const widths = arg('widths', '1280').split(',').map(Number);
const themes = arg('themes', 'light,dark').split(',') as ('light' | 'dark')[];
const routesFilter = arg('routes', '');
const OUT = arg('out', '/tmp/seam');

const ROUTES = ['/', '/colleges', '/campus', '/vision', '/capabilities', '/about', '/help', '/contact', '/app', '/auth', '/404']
  .filter((r) => !routesFilter || r.includes(routesFilter));

type Row = { route: string; width: number; theme: string; boundary: string; y: number; worstDe: number; worstStep: number; budget: number; overBudget: boolean };
const rows: Row[] = [];

const browser = await chromium.launch({ headless: true, args: ['--no-sandbox'] });
mkdirSync(OUT, { recursive: true });
let cells = 0;
for (const width of widths) {
  for (const theme of themes) {
    for (const route of ROUTES) {
      cells++;
      const ctx = await browser.newContext({ viewport: { width, height: 900 }, locale: 'ar-LY', timezoneId: 'UTC', colorScheme: theme, reducedMotion: 'no-preference', extraHTTPHeaders: { 'Accept-Language': 'ar' }, deviceScaleFactor: 1 });
      await ctx.addInitScript(() => { try { sessionStorage.setItem('ulara-intro-skip', '1'); (window as any).__name = (f: unknown) => f; } catch { /* */ } });
      await seedSession(ctx, null, { theme });
      await installMockApi(ctx, { sessionUser: null, routes: standardRoutes() });
      const page = await ctx.newPage();
      try {
        await page.goto(BASE + route, { waitUntil: 'domcontentloaded', timeout: 30000 });
        await page.waitForLoadState('networkidle', { timeout: 10000 }).catch(() => {});
        await page.waitForTimeout(900);
        const findings = await page.evaluate(async () => {
          const main = document.querySelector('main') ?? document.body;
          const secs = Array.from(main.querySelectorAll('section')).filter((s) => !s.parentElement!.closest('section'));
          const label = (el: Element) => el.tagName.toLowerCase() + (el.id ? '#' + el.id : '') + (typeof el.className === 'string' && el.className ? '.' + el.className.trim().split(/\s+/).slice(0, 2).join('.') : '');
          const oklchCache = new Map<string, [number, number, number]>();
          const toOKLab = (r: number, g: number, b: number): [number, number, number] => {
            const key = `${r},${g},${b}`;
            const hit = oklchCache.get(key); if (hit) return hit;
            const f = (c: number) => { c /= 255; return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); };
            const [R, G, B] = [f(r), f(g), f(b)];
            const l = Math.cbrt(0.4122214708 * R + 0.5363325363 * G + 0.0514459929 * B);
            const m = Math.cbrt(0.2119034982 * R + 0.6806995451 * G + 0.1073969566 * B);
            const s = Math.cbrt(0.0883024619 * R + 0.2817188376 * G + 0.6299787005 * B);
            const out: [number, number, number] = [
              0.2104542553 * l + 0.7936177850 * m - 0.0040720468 * s,
              1.9779984951 * l - 2.4285922050 * m + 0.4505937099 * s,
              0.0259040371 * l + 0.7827717662 * m - 0.8086757660 * s,
            ];
            oklchCache.set(key, out); return out;
          };
          const deOK = (a: [number, number, number], b: [number, number, number]) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) * 100;
          const cv = document.createElement('canvas'); cv.width = innerWidth; cv.height = innerHeight;
          const cx = cv.getContext('2d', { willReadFrequently: true })!;
          const out: { boundary: string; y: number; worstDe: number; worstStep: number; budget: number; overBudget: boolean }[] = [];
          for (let i = 0; i < secs.length - 1; i++) {
            const a = secs[i]!, b = secs[i + 1]!;
            const aBottom = a.getBoundingClientRect().bottom + scrollY;
            const bTop = b.getBoundingClientRect().top + scrollY;
            const y = (aBottom + bTop) / 2; // the boundary line in document space
            // park the boundary mid-viewport
            scrollTo({ top: Math.max(0, y - innerHeight / 2), behavior: 'instant' });
            await new Promise((r) => setTimeout(r, 250));
            const vy = y - scrollY;
            if (vy < 12 || vy > innerHeight - 12) continue;
            cx.drawImage(document.documentElement, 0, 0); // html snapshot
            let worstDe = 0, worstStep = 0;
            for (const fx of [0.1, 0.3, 0.5, 0.7, 0.9]) {
              const x = Math.round(innerWidth * fx);
              const col: [number, number, number][] = [];
              for (let dy = -8; dy <= 8; dy++) {
                const d = cx.getImageData(x, Math.round(vy) + dy, 1, 1).data;
                col.push(toOKLab(d[0]!, d[1]!, d[2]!));
              }
              const jump = deOK(col[0]!, col[col.length - 1]!);
              worstDe = Math.max(worstDe, jump);
              for (let k = 1; k < col.length; k++) worstStep = Math.max(worstStep, deOK(col[k - 1]!, col[k]!));
            }
            // a designed night bridge (dark scene neighbouring a paper scene) gets the wider budget
            const nightJoin = (a as HTMLElement).dataset.scene === 'night' || (b as HTMLElement).dataset.scene === 'night' || (a as HTMLElement).dataset.theme === 'dark' || (b as HTMLElement).dataset.theme === 'dark';
            const budget = nightJoin ? 6 : 2;
            out.push({ boundary: `${label(a)} → ${label(b)}`, y: Math.round(y), worstDe: +worstDe.toFixed(2), worstStep: +worstStep.toFixed(2), budget, overBudget: worstDe > budget || worstStep > 3 });
          }
          scrollTo({ top: 0, behavior: 'instant' });
          return out;
        });
        for (const f of findings) rows.push({ route, width, theme, ...f });
        console.log(`[SEAM] ${route}@${width}:${theme} boundaries=${findings.length} over=${findings.filter((f) => f.overBudget).length}`);
      } catch (e) {
        console.log(`[SEAM] SKIP ${route}: ${String(e).slice(0, 80)}`);
      }
      await ctx.close();
    }
  }
}
await browser.close();
const over = rows.filter((r) => r.overBudget);
writeFileSync(join(OUT, 'seam-findings.json'), JSON.stringify({ generatedAt: new Date().toISOString(), cells, rows }, null, 1));
const md = ['# seam-audit — r394', '', `cells: ${cells}, boundaries: ${rows.length}, OVER BUDGET: ${over.length}`, `worst ΔE: ${Math.max(0, ...rows.map((r) => r.worstDe))} · worst row step: ${Math.max(0, ...rows.map((r) => r.worstStep))}`, '', '| route | w | theme | boundary | ΔE (budget) | max step | verdict |', '|---|---|---|---|---|---|---|'];
for (const r of rows) md.push(`| ${r.route} | ${r.width} | ${r.theme} | ${r.boundary} | ${r.worstDe} (${r.budget}) | ${r.worstStep} | ${r.overBudget ? 'OVER' : 'ok'} |`);
writeFileSync(join(OUT, 'seam-report.md'), md.join('\n') + '\n');
console.log(`[SEAM] DONE boundaries=${rows.length} overBudget=${over.length} worstDe=${Math.max(0, ...rows.map((r) => r.worstDe))} worstStep=${Math.max(0, ...rows.map((r) => r.worstStep))} -> ${OUT}/seam-report.md`);
