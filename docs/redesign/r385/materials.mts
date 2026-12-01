#!/usr/bin/env tsx
/**
 * materials.mts — r385 materials audit: are corners and shadows TOKEN-FED? (L1)
 *
 * Why it exists: sweep.ts's RADIUS_OR_SHADOW entry is an INVENTORY (every element with
 * a nonzero corner or any shadow — 306 rows on the landing alone), so it cannot rank a
 * fix or ever go green. This harness asks the craft question instead, against the live
 * cascade: is the computed corner on the radius ladder, and does the computed shadow
 * equal a shadow token resolved *in that element's own context* (scoped overrides such
 * as .sg-section or [data-theme=dark] included)?
 *
 * Percent circles and inset-only rings are sanctioned primitives: counted, not defects.
 *
 * Usage: npx tsx docs/redesign/r385/materials.mts [--widths 390,1440] [--themes light,dark]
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

const SCALE = `(() => {
  const names = new Set();
  const visit = (rules) => {
    for (const rule of rules || []) {
      if (rule.style) for (const p of rule.style) if (/^--(r|elev|shadow)-/.test(p)) names.add(p);
      if (rule.cssRules) visit(rule.cssRules);
    }
  };
  for (const sheet of document.styleSheets) { try { visit(sheet.cssRules); } catch (e) {} }
  const probe = document.createElement('div');
  probe.style.cssText = 'position:absolute;inset-block-start:-9999px;inline-size:40px;block-size:40px';
  document.body.appendChild(probe);
  const radii = {}, shadows = {};
  for (const t of [...names].sort()) {
    probe.style.borderRadius = 'var(' + t + ')';
    const rv = getComputedStyle(probe).borderTopLeftRadius;
    if (rv && rv !== '0px' && (rv.endsWith('px') || rv.endsWith('%'))) radii[t] = rv;
    probe.style.borderRadius = '';
    probe.style.boxShadow = 'var(' + t + ')';
    const sv = getComputedStyle(probe).boxShadow;
    if (sv && sv !== 'none') shadows[t] = sv;
    probe.style.boxShadow = '';
  }
  probe.remove();
  return { radii, shadows };
})()`;

function collectScript(radiusPx: number[], resolved: Record<string, string>) {
  return `(() => {
  const RADII = ${JSON.stringify(radiusPx)};
  const TOKENS = ${JSON.stringify(Object.keys(resolved))};
  // Token -> value resolved at :root. A custom property's computed value is the
  // token TEXT (var() substituted, color-mix() left unevaluated), so it can never
  // be string-compared to a computed box-shadow; resolve it through a probe.
  const RESOLVED = ${JSON.stringify(resolved)};
  const norm = (s) => s.replace(/\\s+/g, ' ').replace(/\\d+(?:\\.\\d+)?/g, (n) => String(Math.round(Number(n) * 1000) / 1000)).trim();
  const name = (el) => el.tagName.toLowerCase() + (el.classList.length ? '.' + [...el.classList].slice(0, 3).join('.') : '');
  const radiusAll = [], radiusBad = [], shadowBad = [];
  const usage = {};
  let shadowed = 0, rings = 0, percent = 0;
  for (const el of document.querySelectorAll('body *')) {
    const cs = getComputedStyle(el);
    if (cs.visibility !== 'visible' || cs.display === 'none' || cs.opacity === '0') continue;
    const r = el.getBoundingClientRect();
    if (r.width <= 0 || r.height <= 0) continue;
    const corners = [cs.borderTopLeftRadius, cs.borderTopRightRadius, cs.borderBottomRightRadius, cs.borderBottomLeftRadius];
    if (corners.some((c) => c && c !== '0px')) {
      radiusAll.push(1);
      if (corners.some((c) => c.trim().endsWith('%'))) percent += 1;
      else {
        const off = corners.find((c) => {
          if (c.trim() === '0px') return false;
          const m = /^([\\d.]+)px$/.exec(c.trim());
          return m ? !RADII.includes(Number(m[1])) : true;
        });
        if (off) radiusBad.push({ el: name(el), value: off, w: Math.round(r.width), h: Math.round(r.height) });
      }
    }
    const sh = cs.boxShadow;
    if (sh && sh !== 'none') {
      shadowed += 1;
      const parts = sh.split(/,(?![^(]*\\))/);
      if (parts.every((p) => /inset\\s*$/.test(p.trim()))) { rings += 1; continue; }
      const n = norm(sh);
      const hit = Object.keys(RESOLVED).find((t) => RESOLVED[t] === n);
      if (hit) usage[hit] = (usage[hit] || 0) + 1;
      else {
        // Scoped override? Resolve the tokens inside THIS element's cascade.
        const probe = document.createElement('span');
        probe.style.cssText = 'position:absolute;inline-size:1px;block-size:1px;opacity:0;pointer-events:none';
        el.appendChild(probe);
        let scoped = null;
        for (const t of TOKENS) {
          probe.style.boxShadow = 'var(' + t + ')';
          const v = getComputedStyle(probe).boxShadow;
          if (v && v !== 'none' && norm(v) === n) { scoped = t; break; }
        }
        probe.remove();
        if (scoped) { const k = 'scoped ' + scoped; usage[k] = (usage[k] || 0) + 1; }
        else shadowBad.push({ el: name(el), value: sh.slice(0, 200) });
      }
    }
  }
  return { radius: radiusAll.length, radiusBad, shadowed, rings, percent, usage, shadowBad };
})()`;
}

type Scale = { radii: Record<string, string>; shadows: Record<string, string> };

const normShadow = (s: string) =>
  s.replace(/\s+/g, ' ')
    .replace(/\d+(?:\.\d+)?/g, (n: string) => String(Math.round(Number(n) * 1000) / 1000))
    .trim();

function px(v: string): number | null {
  const m = /^([\d.]+)px$/.exec(v.trim());
  return m ? Number(m[1]) : null;
}

type CellResult = { route: string; width: number; theme: string; raw: { radius: number; radiusBad: Array<{ el: string; value: string; w: number; h: number }>; shadowed: number; rings: number; percent: number; usage: Record<string, number>; shadowBad: Array<{ el: string; value: string }> } };

async function main() {
  const argv = process.argv.slice(2);
  const wIdx = argv.indexOf('--widths');
  const widths = wIdx >= 0 ? argv[wIdx + 1].split(',').map(Number) : [390, 1440];
  const tIdx = argv.indexOf('--themes');
  const themes = (tIdx >= 0 ? argv[tIdx + 1].split(',') : ['light', 'dark']) as Array<'light' | 'dark'>;
  mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch();
  const scales: Record<string, Scale> = {};
  const cells: CellResult[] = [];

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
        await page.waitForTimeout(700);
        const scale = (await page.evaluate(SCALE)) as Scale;
        scales[theme] = scales[theme] || scale;
        const ladder = Object.entries(scale.radii).map(([, v]) => px(v)).filter((n): n is number => n !== null);
        const resolved: Record<string, string> = {};
        for (const [tok, v] of Object.entries(scale.shadows)) resolved[tok] = normShadow(v);
        const raw = (await page.evaluate(collectScript(ladder, resolved))) as CellResult['raw'];
        cells.push({ route, width, theme, raw });
        await ctx.close();
      }
    }
  }
  await browser.close();
  if (!cells.length) throw new Error('no cells');

  const radiusBad = new Map<string, { value: string; count: number; els: Set<string>; routes: Set<string> }>();
  const shadowBad = new Map<string, { value: string; count: number; els: Set<string>; routes: Set<string> }>();
  const total = { radius: 0, radiusOff: 0, shadowed: 0, rings: 0, percent: 0, shadowOff: 0 };
  const usage = new Map<string, number>();
  for (const cell of cells) {
    const r0 = cell.raw;
    total.radius += r0.radius; total.shadowed += r0.shadowed; total.rings += r0.rings; total.percent += r0.percent;
    for (const [tok, n] of Object.entries(r0.usage)) usage.set(tok, (usage.get(tok) || 0) + n);
    for (const b of r0.radiusBad) {
      total.radiusOff += 1;
      const rec = radiusBad.get(b.value) || { value: b.value, count: 0, els: new Set<string>(), routes: new Set<string>() };
      rec.count += 1; rec.els.add(b.el); rec.routes.add(cell.route); radiusBad.set(b.value, rec);
    }
    for (const b of r0.shadowBad) {
      total.shadowOff += 1;
      const rec = shadowBad.get(b.value) || { value: b.value, count: 0, els: new Set<string>(), routes: new Set<string>() };
      rec.count += 1; rec.els.add(b.el); rec.routes.add(cell.route); shadowBad.set(b.value, rec);
    }
  }

  const defects = [
    ...[...radiusBad.values()].map((r) => ({ class: 'radius/off-ladder', severity: 'P2', route: [...r.routes].join(','), detail: `${r.value} on ${[...r.els].slice(0, 3).join(' ')}`, count: r.count })),
    ...[...shadowBad.values()].map((s) => ({ class: 'shadow/not-token-fed', severity: 'P2', route: [...s.routes].join(','), detail: `${s.value} on ${[...s.els].slice(0, 3).join(' ')}`, count: s.count })),
  ];
  const out = {
    generated: new Date().toISOString(),
    base: BASE, widths, themes,
    scales,
    totals: total,
    tokenUsage: [...usage.entries()].sort((a, b) => b[1] - a[1]),
    defects,
    offLadderRadius: [...radiusBad.values()].map((r) => ({ value: r.value, count: r.count, els: [...r.els].slice(0, 6), routes: [...r.routes] })).sort((a, b) => b.count - a.count),
    notTokenFedShadow: [...shadowBad.values()].map((s) => ({ value: s.value, count: s.count, els: [...s.els].slice(0, 6), routes: [...s.routes] })).sort((a, b) => b.count - a.count),
    cells: cells.map((c) => ({ route: c.route, width: c.width, theme: c.theme, radius: c.raw.radius, radiusOff: c.raw.radiusBad.length, shadowed: c.raw.shadowed, shadowOff: c.raw.shadowBad.length })),
  };
  writeFileSync(join(OUT, 'materials.json'), JSON.stringify(out, null, 2));

  const share = (n: number) => total.shadowed ? `${Math.round((n / total.shadowed) * 100)}%` : '0%';
  const md = [
    `# r385 materials — corners on the ladder, shadows token-fed (${new Date().toISOString()})`,
    '',
    `Base ${BASE} · ${widths.join('/')}px · ${themes.join('+')} · ${cells.length} cells`,
    '',
    `- rounded elements: ${total.radius} (of which ${total.percent} percent-circle)`,
    `- off-ladder corners: ${total.radiusOff}`,
    `- shadowed elements: ${total.shadowed} (of which ${total.rings} inset-only rings, sanctioned)`,
    `- shadows not supplied by a shadow token in their own cascade: ${total.shadowOff}`,
    '',
    '## Shadows by token (share of token-fed shadowed elements)',
    ...[...usage.entries()].sort((a, b) => b[1] - a[1]).map(([tok, n]) => `- ${tok} ×${n} (${share(n)})`),
    '',
    `## Off-ladder corners — ${radiusBad.size} distinct, ${total.radiusOff} instance(s)`,
    ...[...radiusBad.values()].sort((a, b) => b.count - a.count).map((r) => `- ${r.value} ×${r.count} · ${[...r.els].slice(0, 3).join(' ')} · ${[...r.routes].join(',')}`),
    '',
    `## Shadows not token-fed — ${shadowBad.size} distinct, ${total.shadowOff} instance(s)`,
    ...[...shadowBad.values()].sort((a, b) => b.count - a.count).slice(0, 40).map((s) => `- ×${s.count} ${s.value.slice(0, 150)} · ${[...s.els].slice(0, 2).join(' ')} · ${[...s.routes].join(',')}`),
    '',
    '## Radius ladder (resolved in-browser)',
    ...Object.entries(scales[themes[0]]?.radii || {}).map(([tok, v]) => `- ${tok} = ${v}`),
  ].join('\n');
  writeFileSync(join(OUT, 'materials.md'), md);
  console.log(`[MATERIALS] corners off-ladder ${total.radiusOff}/${total.radius} · shadows not token-fed ${total.shadowOff}/${total.shadowed} → ${join(OUT, 'materials.md')}`);
}

main().catch((e) => { console.error('[MATERIALS] ' + (e?.message || e)); process.exit(2); });
