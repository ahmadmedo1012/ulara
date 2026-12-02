#!/usr/bin/env node
/**
 * harmony-audit.mjs — r387 lane H §3.3. Computed-style census per route x theme
 * x width x fixture set. Measures: colour palette vs token seats (OKLab dE),
 * near-duplicate seats, pure black/white leaks, warm/cool mixing, type / shape /
 * shadow / spacing / motion / icon sets. Read-only: never changes the app.
 * Usage (repo root, preview on :4173):
 *   npx tsx docs/redesign/r387/harmony-audit.mjs [--widths 390,1440] [--sets clean,stress] [--out DIR]
 */
import { chromium } from 'playwright';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { installMockApi, seedSession } from '../../../frontend/tests/e2e/fixtures/mock-transport';
import { ROLE_USERS } from '../../../frontend/tests/e2e/fixtures/api-fixtures';
import { stressRoutes } from '../../../frontend/tests/e2e/fixtures/stress-fixtures';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const BASE = process.env.ULARA_E2E_BASE_URL || 'http://localhost:4173';
const arg = (n, d) => { const i = process.argv.indexOf(n); return i >= 0 ? process.argv[i + 1] : d; };
const WIDTHS = arg('--widths', '390,1440').split(',').map(Number);
const SETS = arg('--sets', 'clean,stress').split(',');
const OUT = resolve(arg('--out', join(ROOT, 'docs/redesign/r387/evidence')));

const ROUTES = [
  ['/', 'PUBLIC'], ['/student/courses', 'STUDENT'], ['/teacher/dashboard', 'TEACHER'],
  ['/admin/dashboard', 'ADMIN'], ['/quality/dashboard', 'QUALITY'], ['/owner/dashboard', 'OWNER'], ['/institution', 'ADMIN'],
];

// ---- colour maths (sRGB -> OKLab), no deps
const lin = (c) => { c /= 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
function oklab([r, g, b]) {
  const R = lin(r), G = lin(g), B = lin(b);
  const l = Math.cbrt(0.4122214708 * R + 0.5363325363 * G + 0.0514459929 * B);
  const m = Math.cbrt(0.2119034982 * R + 0.6806995451 * G + 0.1073969566 * B);
  const s = Math.cbrt(0.0883024619 * R + 0.2817188376 * G + 0.6299787005 * B);
  return [0.2104542553 * l + 0.7936177850 * m - 0.0040720468 * s, 1.9779984951 * l - 2.4285922050 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.8086757660 * s];
}
// dE in OKLab x100 (approx. JND ~ 2)
const dE = (a, b) => 100 * Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const hueC = (lab) => ({ h: (Math.atan2(lab[2], lab[1]) * 180 / Math.PI + 360) % 360, c: Math.hypot(lab[1], lab[2]) });
const parseRgb = (s) => { const m = /rgba?\(([^)]+)\)/.exec(s); if (!m) return null; const p = m[1].split(/[ ,\/]+/).filter(Boolean).map(Number); return p.length >= 3 ? { rgb: p.slice(0, 3), a: p[3] ?? 1 } : null; };

// ---- in-page collector
const COLLECT = `(() => {
  const gs = (el, p) => getComputedStyle(el)[p];
  // token seats: every custom property that resolves to a colour
  const probe = document.createElement('i'); document.body.appendChild(probe);
  const seats = {}; const motion = {};
  const names = new Set();
  for (const sh of document.styleSheets) { let rules; try { rules = sh.cssRules; } catch { continue; }
    const walk = (rs) => { for (const r of rs) { if (r.style) for (const p of r.style) if (p.startsWith('--')) names.add(p); if (r.cssRules) walk(r.cssRules); } }; walk(rules); }
  const rootCS = getComputedStyle(document.documentElement);
  for (const n of names) {
    const raw = rootCS.getPropertyValue(n).trim(); if (!raw) continue;
    if (/^[\\d.]+m?s$/.test(raw)) { motion[n] = raw; continue; }
    probe.style.color = ''; probe.style.color = 'var(' + n + ')';
    const c = getComputedStyle(probe).color; if (probe.style.color && /^rgb/.test(c) && !/^(--(?:fs|r|sp|dur|ease))/.test(n)) seats[n] = c;
  }
  probe.remove();
  const C = {}, T = { fontSize: {}, lineHeight: {}, fontWeight: {}, fontFamily: {} }, S = { radius: {}, borderWidth: {}, shadow: {}, gap: {}, ctrlH: {}, iconBox: {}, iconStroke: {} }, M = { duration: {}, easing: {} };
  const add = (o, k, w) => { if (k) o[k] = (o[k] || 0) + (w || 1); };
  const colorsIn = (str) => (str.match(/rgba?\\([^)]*\\)/g) || []);
  for (const el of document.querySelectorAll('body *')) {
    const r = el.getBoundingClientRect(); if (!r.width || !r.height) continue;
    const cs = getComputedStyle(el);
    const isSvgShape = el instanceof SVGElement && el.tagName !== 'svg';
    const hasText = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
    if (hasText) { add(C, 'text|' + cs.color); add(T.fontSize, cs.fontSize); add(T.lineHeight, cs.fontSize + '/' + cs.lineHeight); add(T.fontWeight, cs.fontWeight); add(T.fontFamily, cs.fontFamily.split(',')[0].replace(/["']/g,'').trim()); }
    if (cs.backgroundColor !== 'rgba(0, 0, 0, 0)') add(C, 'bg|' + cs.backgroundColor);
    for (const side of ['Top','Right','Bottom','Left']) if (parseFloat(cs['border'+side+'Width']) > 0 && cs['border'+side+'Style'] !== 'none') { add(C, 'border|' + cs['border'+side+'Color']); add(S.borderWidth, cs['border'+side+'Width']); }
    for (const c of colorsIn(cs.backgroundImage)) add(C, 'gradient|' + c);
    if (cs.boxShadow !== 'none') { add(S.shadow, cs.boxShadow); for (const c of colorsIn(cs.boxShadow)) add(C, 'shadow|' + c); }
    if (isSvgShape) { if (cs.fill && cs.fill.startsWith('rgb')) add(C, 'svgfill|' + cs.fill); if (cs.stroke && cs.stroke.startsWith('rgb')) add(C, 'svgstroke|' + cs.stroke); }
    if (el.tagName === 'svg') { const w = Math.round(r.width), h = Math.round(r.height); if (w <= 40) { add(S.iconBox, w + 'x' + h); const sw = el.querySelector('[stroke-width]')?.getAttribute('stroke-width') || cs.strokeWidth; add(S.iconStroke, sw); } }
    if (cs.borderTopLeftRadius !== '0px') add(S.radius, cs.borderTopLeftRadius);
    if (cs.gap !== 'normal' && cs.gap !== '0px') add(S.gap, cs.rowGap + ' ' + cs.columnGap);
    if (el.tagName === 'BUTTON' || el.getAttribute('role') === 'button' || el.tagName === 'INPUT' || el.tagName === 'SELECT') add(S.ctrlH, Math.round(r.height));
    const durs = cs.transitionDuration.split(',').map(s => s.trim()), props = cs.transitionProperty.split(',').map(s=>s.trim()), eas = cs.transitionTimingFunction.split(/,(?![^(]*\\))/).map(s => s.trim());
    durs.forEach((d, i) => { if (d !== '0s' && props[i % props.length] !== 'none') { add(M.duration, 'transition|' + d); add(M.easing, eas[i % eas.length]); } });
    if (cs.animationName !== 'none') { cs.animationDuration.split(',').forEach(d => d !== '0s' && d !== 'auto' && add(M.duration, 'animation|' + d.trim())); cs.animationTimingFunction.split(/,(?![^(]*\\))/).forEach(e => add(M.easing, e.trim())); }
  }
  return { seats, motion, C, T, S, M };
})()`;

function merge(dst, src) { for (const [k, v] of Object.entries(src)) { if (v && typeof v === 'object') merge(dst[k] ??= {}, v); else dst[k] = (dst[k] || 0) + v; } }

async function main() {
  mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch();
  const agg = { C: {}, T: {}, S: {}, M: {} }; const seats = {}; const motionTokens = {}; const perRoute = {};
  for (const set of SETS) for (const [route, role] of ROUTES) for (const width of WIDTHS) for (const theme of ['light', 'dark']) {
    const ctx = await browser.newContext({ viewport: { width, height: 900 } });
    const page = await ctx.newPage();
    await page.addInitScript(() => { try { sessionStorage.setItem('ulara-intro-skip', '1'); } catch {} });
    const user = role === 'PUBLIC' ? null : ROLE_USERS[role];
    await seedSession(ctx, user, { theme, selectedInstitution: role === 'ADMIN' });
    await installMockApi(ctx, { sessionUser: user, selectedInstitution: role === 'ADMIN', ...(set === 'stress' ? { routes: stressRoutes() } : {}) });
    try {
      await page.goto(BASE + route, { waitUntil: 'domcontentloaded' });
      await page.waitForTimeout(1000);
      const d = await page.evaluate(COLLECT);
      seats[theme] = { ...(seats[theme] || {}), ...d.seats }; Object.assign(motionTokens, d.motion);
      const key = `${set}|${route}|${width}|${theme}`;
      perRoute[key] = { colours: Object.keys(d.C).length };
      for (const g of ['C', 'T', 'S', 'M']) merge(agg[g], Object.fromEntries(Object.entries(d[g]).map(([k, v]) => [k, typeof v === 'object' ? { ...v } : v])) , 0);
      // keep theme-aware colour counts
      for (const [k, n] of Object.entries(d.C)) { agg.C['@' + theme] ??= {}; agg.C['@' + theme][k] = (agg.C['@' + theme][k] || 0) + n; }
    } catch (e) { perRoute[`${set}|${route}|${width}|${theme}`] = { error: String(e.message || e) }; }
    await ctx.close();
  }
  await browser.close();

  // ---- analysis
  const report = { generated: new Date().toISOString(), widths: WIDTHS, sets: SETS };
  const findings = { offToken: [], pureBW: [], warmCool: [], seatDupes: [] };
  for (const theme of ['light', 'dark']) {
    // seats of BOTH themes count: dark surfaces (preloader, phone mock) legitimately sit inside light pages
    const sl = [...Object.entries(seats.dark || {}), ...Object.entries(seats.light || {})].map(([n, c]) => { const p = parseRgb(c); return p && p.a === 1 ? { n, c, lab: oklab(p.rgb) } : null; }).filter(Boolean);
    const uniq = new Map(); for (const s of sl) { const k = s.c; (uniq.get(k) || uniq.set(k, []).get(k)).push(s.n); }
    const seatList = [...uniq.entries()].map(([c, names]) => ({ c, names, lab: oklab(parseRgb(c).rgb) }));
    const own = Object.values(seats[theme] || {}).map(parseRgb).filter(p => p && p.a === 1); const ownNames = {}; for (const [n, c] of Object.entries(seats[theme] || {})) (ownNames[c] ??= []).push(n);
    const ownList = Object.keys(ownNames).map(c => ({ c, names: ownNames[c], lab: oklab(parseRgb(c).rgb) })).filter(x => parseRgb(x.c).a === 1);
    for (let i = 0; i < ownList.length; i++) for (let j = i + 1; j < ownList.length; j++) { const d = dE(ownList[i].lab, ownList[j].lab); if (d > 0 && d < 3) findings.seatDupes.push({ theme, a: ownList[i].names[0], b: ownList[j].names[0], dE: +d.toFixed(2) }); }
    const used = agg.C['@' + theme] || {};
    for (const [k, n] of Object.entries(used)) {
      const [kind, css] = k.split('|'); const p = parseRgb(css); if (!p) continue;
      const lab = oklab(p.rgb); const {h, c} = hueC(lab);
      let best = { d: 1e9, n: '' }; for (const s of seatList) { const d = dE(lab, s.lab); if (d < best.d) best = { d, n: s.names[0] }; }
      if (best.d > 3 && p.a > 0.02) findings.offToken.push({ theme, kind, css, count: n, nearestSeat: best.n, dE: +best.d.toFixed(1) });
      if (kind !== 'shadow' && p.a >= 0.5 && ((p.rgb.every(v => v === 0)) || p.rgb.every(v => v === 255))) findings.pureBW.push({ theme, kind, css, count: n, tokenSeat: seatList.some(s => s.c === css && s.names.some(x => /^--(white|black)$/.test(x))) });
      if (kind !== 'shadow' && c > 0.03 && h > 190 && h < 265) findings.warmCool.push({ theme, kind, css, hue: Math.round(h), chroma: +c.toFixed(3), count: n });
    }
  }
  for (const f of ['offToken', 'pureBW', 'warmCool']) findings[f].sort((a, b) => b.count - a.count);
  const top = (o) => Object.entries(o || {}).sort((a, b) => b[1] - a[1]);
  report.counts = {
    fontSize: top(agg.T.fontSize).length, lineHeightPairs: top(agg.T.lineHeight).length, fontWeight: top(agg.T.fontWeight).length, fontFamily: top(agg.T.fontFamily).length,
    radius: top(agg.S.radius).length, borderWidth: top(agg.S.borderWidth).length, shadow: top(agg.S.shadow).length, ctrlHeights: top(agg.S.ctrlH).length, iconBoxes: top(agg.S.iconBox).length, iconStroke: top(agg.S.iconStroke).length,
    gapPairs: top(agg.S.gap).length, durations: top(agg.M.duration).length, easings: top(agg.M.easing).length,
    offTokenColours: findings.offToken.length, pureBWLeaks: findings.pureBW.length, coolHueColours: findings.warmCool.length, nearDuplicateSeats: findings.seatDupes.length,
  };
  report.sets_ = { fontSize: top(agg.T.fontSize), lineHeight: top(agg.T.lineHeight), fontFamily: top(agg.T.fontFamily), radius: top(agg.S.radius), shadow: top(agg.S.shadow), ctrlH: top(agg.S.ctrlH), iconBox: top(agg.S.iconBox), iconStroke: top(agg.S.iconStroke), borderWidth: top(agg.S.borderWidth), duration: top(agg.M.duration), easing: top(agg.M.easing) };
  report.motionTokens = motionTokens; report.findings = findings; report.perRoute = perRoute;
  writeFileSync(join(OUT, 'harmony.json'), JSON.stringify(report, null, 2));
  const md = ['# harmony-audit', '', '```json', JSON.stringify(report.counts, null, 2), '```', '',
    '## off-token colours (top 25)', ...findings.offToken.slice(0, 25).map(f => `- ${f.theme} ${f.kind} ${f.css} x${f.count} -> ${f.nearestSeat} dE ${f.dE}`),
    '', '## pure black/white', ...findings.pureBW.slice(0, 25).map(f => `- ${f.theme} ${f.kind} ${f.css} x${f.count}${f.tokenSeat ? ' (= --white/--black seat)' : ''}`),
    '', '## cool-hue (190-265deg, indigo ink at ~285 excluded) non-shadow colours', ...findings.warmCool.slice(0, 25).map(f => `- ${f.theme} ${f.kind} ${f.css} hue ${f.hue} x${f.count}`),
    '', '## near-duplicate seats (dE<3)', ...findings.seatDupes.slice(0, 40).map(f => `- ${f.theme} ${f.a} ~ ${f.b} dE ${f.dE}`)].join('\n');
  writeFileSync(join(OUT, 'harmony.md'), md);
  console.log(JSON.stringify(report.counts));
}
main().catch((e) => { console.error('[HARMONY] ' + (e?.stack || e)); process.exit(2); });
