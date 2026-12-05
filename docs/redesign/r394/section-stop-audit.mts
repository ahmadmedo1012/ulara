#!/usr/bin/env tsx
/**
 * r394 W1(c) — section-stop-audit: EVERY top-level section of every
 * sectioned page, the SAME stop grammar (the sticky-runway pin),
 * first = middle = last.
 *
 * Generalises frontend/tests/r305/band-scroll-stop.e2e.ts. Attach-only:
 *   (cd frontend && npx vite preview --port 4173 --strictPort &)
 *   ULARA_E2E_BASE_URL=http://localhost:4173 npx tsx docs/redesign/r394/section-stop-audit.mts --out /tmp/stop
 * Flags: --routes <substr> --widths 1440,390 --out <dir>
 *
 * Per section (document order, top-level only): resolve the EFFECTIVE
 * stage (the sticky child when the nominal one is static — #stars' own
 * scene, the faq head, hero/cta stop seats), step the scroll 20 px
 * across the section's extent, record how many px the stage stays
 * seated at its own sticky inset (|stage.top − inset| ≤ 2), the pattern
 * (sticky-runway / sticky-scene / flow / none), the runway length.
 * Exit 0 always (a worklist); JSON + report.md written.
 */
import { chromium } from 'playwright';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { installMockApi, seedSession, standardRoutes } from '../../../frontend/tests/e2e/fixtures/mock-transport';

const BASE = process.env.ULARA_E2E_BASE_URL || 'http://localhost:4173';
const argv = process.argv.slice(2);
const arg = (k: string, d: string) => { const i = argv.indexOf('--' + k); return i >= 0 ? (argv[i + 1] ?? d) : d; };
const widths = arg('widths', '1440,390').split(',').map(Number);
const routesFilter = arg('routes', '');
const OUT = arg('out', '/tmp/stop');

const ROUTES = ['/', '/colleges', '/campus', '/vision', '/capabilities', '/competitions', '/about', '/help', '/contact', '/app', '/legal/privacy', '/404']
  .filter((r) => !routesFilter || r.includes(routesFilter));

type Row = { route: string; width: number; idx: number; total: number; el: string; pattern: string; pinnedPx: number; vh: number; runway: number; note?: string };
const rows: Row[] = [];

const browser = await chromium.launch({ headless: true, args: ['--no-sandbox'] });
mkdirSync(OUT, { recursive: true });
let cells = 0;
for (const width of widths) {
  for (const route of ROUTES) {
    cells++;
    const ctx = await browser.newContext({ viewport: { width, height: width >= 768 ? 900 : 844 }, locale: 'ar-LY', timezoneId: 'UTC', reducedMotion: 'no-preference', extraHTTPHeaders: { 'Accept-Language': 'ar' } });
    await ctx.addInitScript(() => { try { sessionStorage.setItem('ulara-intro-skip', '1'); (window as any).__name = (f: unknown) => f; } catch { /* */ } });
    await seedSession(ctx, null, { theme: 'light' });
    await installMockApi(ctx, { sessionUser: null, routes: standardRoutes() });
    const page = await ctx.newPage();
    try {
      await page.goto(BASE + route, { waitUntil: 'domcontentloaded', timeout: 30000 });
      await page.waitForLoadState('networkidle', { timeout: 10000 }).catch(() => {});
      await page.waitForTimeout(900);
      const data = await page.evaluate(async () => {
        const main = document.querySelector('main') ?? document.body;
        const all = Array.from(main.querySelectorAll('section'));
        const tops = all.filter((s) => !s.parentElement!.closest('section'));
        const vh = innerHeight;
        const out: { el: string; pattern: string; pinnedPx: number; runway: number; note?: string }[] = [];
        for (const el of tops) {
          const cs = getComputedStyle(el);
          // the EFFECTIVE stage: the sticky child when the section's nominal stage is static
          const cand = el.querySelector<HTMLElement>('.w369-band-stage')
            ?? el.querySelector<HTMLElement>('.w369-hero-stop')
            ?? el.querySelector<HTMLElement>('.w369-cta-stop')
            ?? el.querySelector<HTMLElement>('.w369-faq-head')
            ?? el.querySelector<HTMLElement>('.p369-band-stage')
            ?? el;
          const stagePos = getComputedStyle(cand).position;
          const inset = parseFloat(getComputedStyle(cand).insetBlockStart || '0') || 0;
          const selfPos = cs.position;
          let pattern = 'none';
          if (stagePos === 'sticky' && cand !== el) pattern = selfPos === 'sticky' ? 'sticky-runway' : 'sticky-scene';
          else if (stagePos === 'sticky') pattern = 'sticky-runway';
          else if (selfPos === 'sticky') pattern = 'sticky-scene';
          else if (selfPos === 'relative') pattern = 'relative';
          else pattern = 'flow';
          const top0 = Math.max(0, el.getBoundingClientRect().top + scrollY);
          const extent = el.offsetHeight;
          let pinned = 0;
          if (extent > 0 && top0 < document.body.scrollHeight + vh) {
            for (let y = Math.max(0, top0 - vh); y < Math.min(document.body.scrollHeight, top0 + extent); y += 20) {
              scrollTo({ top: y, behavior: 'instant' });
              await new Promise((r) => setTimeout(r, 6));
              if (Math.abs(cand.getBoundingClientRect().top - inset) <= 2) pinned += 20;
            }
          }
          const head = el.querySelector<HTMLElement>('.w369-band-head, .w369-faq-head, .w369-hero-stop, .w369-cta-stop');
          out.push({
            el: el.tagName.toLowerCase() + (el.id ? '#' + el.id : '') + (el.className && typeof el.className === 'string' ? '.' + el.className.split(' ').slice(0, 2).join('.') : ''),
            pattern,
            pinnedPx: pinned,
            runway: head ? Math.round(head.getBoundingClientRect().height) : extent,
            note: pinned === 0 && pattern.startsWith('sticky') ? 'sticky-but-no-travel' : undefined,
          });
        }
        scrollTo({ top: 0, behavior: 'instant' });
        return { sections: out, vh };
      });
      data.sections.forEach((s, i) => rows.push({ route, width, idx: i + 1, total: data.sections.length, ...s, vh: data.vh }));
      console.log(`[STOP] ${route} @${width}: ${data.sections.length} sections`);
    } catch (e) {
      rows.push({ route, width, idx: 0, total: 0, el: 'ERROR', pattern: 'none', pinnedPx: 0, vh: 0, runway: 0, note: String(e).slice(0, 120) });
    }
    await ctx.close();
  }
}
await browser.close();
writeFileSync(join(OUT, 'stop-findings.json'), JSON.stringify({ generatedAt: new Date().toISOString(), cells, rows }, null, 1));
const md = ['# section-stop — r394', '', '| route | w | idx/total | section | pattern | seat %vh | runway px |', '|---|---|---|---|---|---|---|'];
for (const r of rows) md.push(`| ${r.route} | ${r.width} | ${r.idx}/${r.total} | ${r.el} | ${r.pattern}${r.note ? ' ⚠' : ''} | ${Math.round((r.pinnedPx / Math.max(1, r.vh)) * 100)}% | ${r.runway} |`);
writeFileSync(join(OUT, 'stop-report.md'), md.join('\n') + '\n');
console.log(`[STOP] DONE cells=${cells} sections=${rows.length} -> ${OUT}/stop-report.md`);
