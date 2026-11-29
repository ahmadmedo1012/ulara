#!/usr/bin/env node
/**
 * r377 — the CLS probe (Sub-agent A "quality-measure").
 *
 * ONE cell = (route × viewport × theme × run). For every cell it records
 * the cumulative layout shift the way the r376 sweep does (same
 * PerformanceObserver, hadRecentInput excluded, same scroll walk), PLUS
 * the shift sources (which nodes moved, prev/cur rects) and the
 * skeleton-phase heights — the two things the r376 report could not say
 * and this round's fix spec needs.
 *
 * Usage:
 *   SWEEP_BASE_URL=http://127.0.0.1:5311 node docs/redesign/r377/measure/cls-probe.mjs
 *       --routes=/colleges/:id,/student/courses/:offeringId
 *       --viewports=390x844,768x1024,1440x900 --theme=light --runs=3
 *       --label=before --out=docs/redesign/r377/measure/cls-before.json
 *
 *   … with a reservation-CSS file injected at document-start to simulate
 *   the fix spec without touching frontend/src (the CSS never enters
 *   the product — it is a harness-side <style> prepended before first
 *   paint so the simulation is honest):
 *       --reserve-css=reserve.css --label=after-sim
 *
 *   --routes     raw paths (:params resolve via the sweep's PARAMS)
 *   --viewports  comma-separated WxH
 *   --theme      light | dark (default light)
 *   --runs       repetitions per cell (default 3; CLS is timing-sensitive)
 *   --browser    chromium | webkit | firefox (default chromium; the
 *                LayoutShift API exists only in Chromium — the other
 *                engines report cls=null, "unsupported", never 0)
 *   --label      label copied into the JSON (before / after-sim / …)
 *   --out        report path (default docs/redesign/r377/measure/cls-raw.json)
 *
 * Needs a running app (vite preview on 5311 or dev on 5310):
 *   SWEEP_BASE_URL=http://127.0.0.1:5311 …
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { chromium, firefox, webkit } from 'playwright';

import { installMockApi, seedSession } from '../../../../frontend/tests/e2e/fixtures/mock-transport.ts';
import { LECTURE_ID, OFFERING_ID, ROLE_USERS } from '../../../../frontend/tests/e2e/fixtures/api-fixtures.ts';

const here = dirname(fileURLToPath(import.meta.url));
const repoRoot = resolve(here, '../../../..');
const appBase = (process.env.SWEEP_BASE_URL ?? 'http://127.0.0.1:5311').replace(/\/$/, '');

/* ── arguments ─────────────────────────────────────────────────── */

const argv = process.argv.slice(2);
const flag = (name: string, fallback?: string) => {
  const hit = argv.find((a) => a === `--${name}` || a.startsWith(`--${name}=`));
  if (!hit) return fallback;
  const eq = hit.indexOf('=');
  return eq === -1 ? '1' : hit.slice(eq + 1);
};
const rawRoutes = (flag('routes', '/colleges/:id,/student/courses/:offeringId')!).split(',').map((r) => r.trim()).filter(Boolean);
const viewports = (flag('viewports', '390x844,768x1024,1440x900')!).split(',').map((s) => {
  const [w, h] = s.split('x').map(Number);
  return { width: w!, height: h! };
});
const theme = (flag('theme', 'light') ?? 'light') as 'light' | 'dark';
const runs = Math.max(1, Number(flag('runs', '3')));
const engine = (flag('browser', 'chromium') ?? 'chromium') as 'chromium' | 'webkit' | 'firefox';
const label = flag('label', 'unlabeled')!;
const outPath = resolve(repoRoot, flag('out', 'docs/redesign/r377/measure/cls-raw.json')!);
const quiet = argv.includes('--quiet');
const reserveCssPath = flag('reserve-css');
const reserveCss = reserveCssPath ? readFileSync(resolve(repoRoot, reserveCssPath), 'utf8') : null;

/* ── route universe: the sweep's derivation, mirrored read-only ── */

const rolesSrc = readFileSync(resolve(repoRoot, 'frontend/src/lib/routes.ts'), 'utf8');
const ROUTE_CONST: Record<string, string> = {};
for (const m of rolesSrc.matchAll(/^\s{2}(\w+):\s*'([^']+)',/gm)) {
  if (m[1] && m[2]) ROUTE_CONST[m[1]] = m[2];
}

type Role = 'STUDENT' | 'TEACHER' | 'ADMIN' | 'QUALITY' | 'OWNER';
type CellRole = Role | 'guest';

const SHARED_AUTHED = new Set(['/achievements', '/community', '/training', '/document', '/settings']);

function roleFor(path: string): CellRole {
  if (path.startsWith('/student')) return 'STUDENT';
  if (path.startsWith('/teacher')) return 'TEACHER';
  if (path.startsWith('/admin')) return 'ADMIN';
  if (path.startsWith('/institution')) return 'ADMIN';
  if (path.startsWith('/quality')) return 'QUALITY';
  if (path.startsWith('/owner')) return 'OWNER';
  if (SHARED_AUTHED.has(path) || path.startsWith('/training/')) return 'STUDENT';
  return 'guest';
}

/* :param placeholders resolve to the mock transport's own fixture ids,
 * exactly like the r376 sweep (docs/redesign/r376/sweep.impl.mts). */
const PARAMS: Record<string, string> = {
  offeringId: OFFERING_ID,
  lectureId: LECTURE_ID,
  lessonId: '1',
  id: '1',
  templateId: '1',
  meetingId: '1',
  slug: 'intro',
  filename: 'sample.pdf',
};
const resolvePath = (path: string) =>
  path.replace(/:(\w+)/g, (_, key: string) => PARAMS[key] ?? '1');

/* ── page-side instrumentation (plain-JS strings, tsx-proof) ──────
 * A compiled function carries a `__name` helper that does not exist in
 * the browser (learned in r376 — documented in sweep.impl.mts), so
 * everything injected here is a string read as text. */

const CLS_INIT = `
(function r377Init() {
  window.__r377 = { cls: 0, shifts: [], skeleton: { h: null, cls: '', seenAt: -1, goneAt: -1 }, samples: 0 };
  try {
    new PerformanceObserver(function (list) {
      for (const entry of list.getEntries()) {
        if (entry.hadRecentInput) continue;
        window.__r377.cls += entry.value;
        const srcs = [];
        const raw = entry.sources || [];
        for (const s of raw) {
          let name = '(anon)';
          let text = '';
          try {
            const n = s.node;
            if (n && n.nodeName) name = n.nodeName.toLowerCase() + ((typeof n.className === 'string' && n.className) ? '.' + n.className.trim().split(/\\s+/).join('.') : '');
            if (n && n.nodeName === '#text') text = (n.textContent || '').trim().replace(/\\s+/g, ' ').slice(0, 48);
          } catch (_) {}
          let prev = null, cur = null;
          try { if (s.previousRect) prev = { t: Math.round(s.previousRect.y), b: Math.round(s.previousRect.bottom), h: Math.round(s.previousRect.height), w: Math.round(s.previousRect.width) }; } catch (_) {}
          try { if (s.currentRect) cur = { t: Math.round(s.currentRect.y), b: Math.round(s.currentRect.bottom), h: Math.round(s.currentRect.height), w: Math.round(s.currentRect.width) }; } catch (_) {}
          srcs.push({ name: name.slice(0, 100), text, prev, cur });
        }
        window.__r377.shifts.push({ t: Math.round(entry.startTime), value: entry.value, sources: srcs.slice(0, 4) });
      }
    }).observe({ type: 'layout-shift', buffered: true });
  } catch (_) { /* layout-shift unsupported (WebKit/Firefox) */ }
  /* skeleton-phase height sampler: [aria-busy="true"] is the shared
     contract of every skeleton in components/primitives/States.tsx */
  const busyHeights = [];
  window.__r377busy = busyHeights;
  try {
    const sample = function () {
      const el = document.querySelector('[aria-busy="true"]');
      if (el && window.__r377.skeleton.goneAt < 0) {
        const h = Math.round(el.getBoundingClientRect().height);
        busyHeights.push(h);
        window.__r377.skeleton.h = Math.max(window.__r377.skeleton.h || 0, h);
        window.__r377.skeleton.cls = (typeof el.className === 'string' ? el.className : '').slice(0, 120);
        if (window.__r377.skeleton.seenAt < 0) window.__r377.skeleton.seenAt = Math.round(performance.now());
      } else if (!el && window.__r377.skeleton.seenAt >= 0 && window.__r377.skeleton.goneAt < 0) {
        window.__r377.skeleton.goneAt = Math.round(performance.now());
      }
      window.__r377.samples += 1;
    };
    setInterval(sample, 16);
    sample();
  } catch (_) {}
  try { sessionStorage.setItem('ulara-intro-skip', '1'); } catch (_) {}
})();
`;

/* A document-start <style> needs the parser first: on this Chromium
 * document.documentElement is NULL while init scripts run, so a
 * direct append throws and the sheet never lands (r377 forensics,
 * measured: reserveAlive was False on every cell and every earlier
 * sim measured nothing — those files are no-injection variance
 * samples, NOT reservation proofs). Wait for <html> to be inserted,
 * adopt into <head> with an observer, so the sheet survives the
 * boot it is meant to steady. */
const RESERVE_INIT = reserveCss !== null
  ? `(function () { try {
    var st = document.createElement('style');
    st.setAttribute('data-r377-reserve', '1');
    st.textContent = ${JSON.stringify(reserveCss)};
    var place = function () {
      if (st.isConnected || !document.documentElement) return;
      (document.head || document.documentElement).appendChild(st);
    };
    new MutationObserver(place).observe(document, { childList: true, subtree: true });
    place();
  } catch (_) {} })();`
  : null;

const scrollWalk = async (page: import('playwright').Page) => {
  /* string evaluations: a compiled arrow would carry the `__name` helper */
  const h = (await page.evaluate('document.documentElement.scrollHeight')) as number;
  for (let y = 0; y < h; y += 800) {
    await page.evaluate(`window.scrollTo({ top: ${y}, behavior: 'instant' })`);
    await page.waitForTimeout(30);
  }
  await page.evaluate("window.scrollTo({ top: 0, behavior: 'instant' })");
  await page.waitForTimeout(200);
};

/* ── run ───────────────────────────────────────────────────────── */

const started = Date.now();
const launcher = engine === 'webkit' ? webkit : engine === 'firefox' ? firefox : chromium;
const browser =
  engine === 'chromium'
    ? await chromium.launch(process.env.PW_CHROME_CHANNEL === 'bundled' ? {} : { channel: 'chrome' })
    : await launcher.launch();

const cells: Record<string, unknown>[] = [];

for (const raw of rawRoutes) {
  for (const vp of viewports) {
    for (let run = 1; run <= runs; run++) {
      const route = resolvePath(raw);
      const role = roleFor(raw);
      const ctx = await browser.newContext({
        viewport: vp,
        locale: 'ar-LY',
        colorScheme: theme === 'dark' ? 'dark' : 'light',
      });
      const user = role === 'guest' ? null : ROLE_USERS[role];
      await installMockApi(ctx, { sessionUser: user as never });
      await seedSession(ctx, user as never, { theme });
      await ctx.addInitScript({ content: CLS_INIT });
      if (RESERVE_INIT) await ctx.addInitScript({ content: RESERVE_INIT });
      const page = await ctx.newPage();
      const consoleErrors: string[] = [];
      const apiGaps: string[] = [];
      page.on('console', (msg) => {
        if (msg.type() !== 'error') return;
        const text = msg.text().slice(0, 160);
        if (!/vite|React DevTools|Download the React/i.test(text)) consoleErrors.push(text);
      });
      page.on('response', (res) => {
        const url = res.url();
        if (url.includes('/api/') && res.status() >= 500) apiGaps.push(`${res.status()} ${url.replace(appBase, '').slice(0, 70)}`);
      });

      let finalUrl = `${appBase}${route}`;
      let bounced = false;
      let loadError = '';
      try {
        await page.goto(`${appBase}${route}`, { waitUntil: 'networkidle', timeout: 30_000 });
        await page.waitForTimeout(250);
        finalUrl = page.url();
        bounced = new URL(finalUrl).pathname !== route;
        await scrollWalk(page);
      } catch (err) {
        loadError = String(err).slice(0, 160);
      }

      const probe = await page.evaluate(`(() => {
        const q = (sel) => { const el = document.querySelector(sel); return el ? Math.round(el.getBoundingClientRect().height) : null; };
        const footer = document.querySelector('footer');
        const main = document.querySelector('main');
        return {
        cls: window.__r377 ? Number(window.__r377.cls.toFixed(4)) : null,
        shifts: (window.__r377 ? window.__r377.shifts : []).map((s) => ({ t: s.t, value: Number(s.value.toFixed(4)), sources: s.sources })).sort((a, b) => b.value - a.value).slice(0, 8),
        skeleton: window.__r377 ? window.__r377.skeleton : null,
        resolved: {
          pageH: q('.page'),
          collegePageH: q('.page.college-detail'),
          coursePageH: q('.r319s-page'),
          stripH: q('.course-continue'),
          progressValue: (document.querySelector('.course-hero-progress-value') || {}).textContent || null,
          footer: footer ? { h: Math.round(footer.getBoundingClientRect().height), cls: (typeof footer.className === 'string' ? footer.className : '').slice(0, 60) } : null,
          mainSC: main ? main.scrollHeight : null,
          scrollingElement: document.scrollingElement ? document.scrollingElement.tagName.toLowerCase() : null,
        },
        scrollHeight: document.documentElement.scrollHeight,
        overflow: Math.max(0, document.documentElement.scrollWidth - document.documentElement.clientWidth),
        fontsOk: document.fonts && document.fonts.status === 'loaded',
        h1: (document.querySelector('h1') || {}).textContent || '',
      }; })()`) as Record<string, unknown>;

      cells.push({
        route,
        raw,
        role,
        viewport: `${vp.width}x${vp.height}`,
        theme,
        run,
        label,
        finalUrl,
        bounced,
        loadError,
        cls: probe.cls,
        overflow: probe.overflow,
        scrollHeight: probe.scrollHeight,
        fontsOk: probe.fontsOk,
        h1: String(probe.h1).slice(0, 80),
        skeleton: probe.skeleton,
        resolved: probe.resolved,
        shifts: probe.shifts,
        consoleErrors: [...new Set(consoleErrors)].slice(0, 5),
        apiGaps: [...new Set(apiGaps)].slice(0, 5),
        reserveCssApplied: RESERVE_INIT !== null,
        reserveAlive: (await page.evaluate(`!!document.querySelector('style[data-r377-reserve]')`)) as unknown,
      });
      if (!quiet) {
        console.log(`${label} ${role}/${route} @${vp.width}x${vp.height} run${run} → CLS ${probe.cls} · skeleton=${(probe.skeleton as { h?: number | null } | null)?.h ?? 'n/a'}px · h=${probe.scrollHeight}px${loadError ? ' · LOAD-ERROR' : ''}`);
      }
      await page.close();
      await ctx.close();
    }
  }
}

await browser.close();

const report = {
  round: 'r377',
  instrument: 'cls-probe',
  label,
  generatedAt: new Date().toISOString(),
  base: appBase,
  browser: engine,
  theme,
  viewportSpec: flag('viewports')!,
  runsPerCell: runs,
  durationMs: Date.now() - started,
  cells,
};
writeFileSync(outPath, JSON.stringify(report, null, 1));
console.log(`\n── r377 cls-probe (${label}) ── ${cells.length} cells · report → ${outPath}`);
