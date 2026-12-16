#!/usr/bin/env node
/**
 * r437-css-census — the visual-round's static CSS census (a tool, not a ledger).
 *
 * Walks every CSS sheet under frontend/src/styles with a nesting-aware scanner and reports:
 *  · :hover rules NOT inside @media (hover/hover + pointer/fine) — tap-stick risk
 *  · cursor declarations census
 *  · scrollbar / overscroll / gutter / scroll-behavior seats
 *  · 100vh (non-dvh) seats
 *  · ::selection coverage
 *  · raw durations (transition/animation) not riding a var()
 *  · raw border-radius px not riding --w-r-*
 *  · raw box-shadow not riding --w-shadow/--w-press
 *  · raw font-size px not riding --w-fs-*
 *  · prefers-reduced-motion coverage
 *  -webkit-tap-highlight-color / touch-action coverage
 *
 * Usage: node scripts/audit/r437-css-census.mjs [--json out]
 */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';

const ROOT = resolve(import.meta.dirname ?? new URL('.', import.meta.url).pathname, '../..');
const STYLES = join(ROOT, 'frontend/src/styles');

function walk(dir, out = []) {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isDirectory()) walk(p, out);
    else if (e.name.endsWith('.css')) out.push(p);
  }
  return out;
}

const files = walk(STYLES).sort();
const census = { files: files.length, hover: [], cursor: {}, scroll: [], vh: [], selection: [], rawDur: [], rawRadius: [], rawShadow: [], rawFont: [], rm: [], tap: [], touch: [] };

/* strip comments so the scanner sees the real cascade */
const strip = (css) => css.replace(/\/\*[\s\S]*?\*\//g, '');

/** nesting-aware: find :hover declarations outside a hover-capable @media */
function scanHover(rel, css) {
  const re = /:hover/g;
  let m;
  // Build a map of @media ranges with hover guard
  const mediaRanges = [];
  const mediaRe = /@media[^{]*\{/g;
  let mm;
  while ((mm = mediaRe.exec(css))) {
    const start = mm.index;
    const header = mm[0];
    const guarded = /hover\s*:\s*hover/.test(header) && /pointer\s*:\s*(fine|coarse)?/.test(header);
    // find matching close brace
    let depth = 1, i = mediaRe.lastIndex;
    while (i < css.length && depth > 0) { if (css[i] === '{') depth++; else if (css[i] === '}') depth--; i++; }
    mediaRanges.push({ start, end: i, guarded });
  }
  const inGuarded = (pos) => mediaRanges.some((r) => r.start < pos && pos < r.end && r.guarded);
  while ((m = re.exec(css))) {
    // find the declaration context: the line and the enclosing selector
    const lineStart = css.lastIndexOf('\n', m.index) + 1;
    const lineEnd = css.indexOf('\n', m.index);
    const line = css.slice(lineStart, lineEnd === -1 ? undefined : lineEnd).trim();
    if (!inGuarded(m.index)) census.hover.push({ file: rel, line });
  }
}

for (const f of files) {
  const rel = relative(STYLES, f);
  const css = strip(readFileSync(f, 'utf8'));

  scanHover(rel, css);

  for (const m of css.matchAll(/cursor:\s*([a-z-]+)/g)) {
    census.cursor[m[1]] = (census.cursor[m[1]] ?? 0) + 1;
  }
  for (const m of css.matchAll(/(scrollbar-width|scrollbar-gutter|overscroll-behavior|scroll-behavior)\s*:\s*([^;]+)[;}]/g)) {
    census.scroll.push({ file: rel, prop: m[1], value: m[2].trim() });
  }
  for (const m of css.matchAll(/(^|[^d-])100vh/g)) census.vh.push({ file: rel, line: css.slice(0, m.index).split('\n').length });
  if (/::selection/.test(css)) census.selection.push(rel);
  if (/prefers-reduced-motion/.test(css)) census.rm.push(rel);
  if (/-webkit-tap-highlight-color/.test(css)) census.tap.push(rel);
  if (/touch-action/.test(css)) census.touch.push(rel);

  // raw durations: transition/animation lines with an ms/s literal and no var()
  for (const m of css.matchAll(/(transition|animation)[^;{}]*?(--\w[\w-]*)?[^;{}]*?[;{]/g)) {
    const decl = m[0];
    if (/\d+m?s\b/.test(decl) && !/var\(--/.test(decl)) census.rawDur.push({ file: rel, decl: decl.replace(/\s+/g, ' ').slice(0, 90) });
  }
  // raw radii
  for (const m of css.matchAll(/border(-[a-z-]+)-radius\s*:\s*([^;]+)[;}]/g)) {
    if (/\d+px/.test(m[2]) && !/var\(/.test(m[2])) census.rawRadius.push({ file: rel, decl: `${m[1]}: ${m[2].trim()}`.slice(0, 80) });
  }
  // raw shadows
  for (const m of css.matchAll(/box-shadow\s*:\s*([^;]+)[;}]/g)) {
    const v = m[1].trim();
    if (v !== 'none' && !/var\(/.test(v) && !/color-mix/.test(v)) census.rawShadow.push({ file: rel, decl: v.slice(0, 80) });
  }
  // raw font-size
  for (const m of css.matchAll(/font-size\s*:\s*([^;]+)[;}]/g)) {
    if (/[\d.]+px/.test(m[1]) && !/var\(/.test(m[1])) census.rawFont.push({ file: rel, decl: m[1].trim() });
  }
}

const group = (arr, key) => {
  const g = {};
  for (const x of arr) { const k = typeof key === 'function' ? key(x) : x[key]; (g[k] ??= []).push(x); }
  return g;
};

console.log(`files scanned: ${files.length}`);
console.log(`\n── :hover OUTSIDE hover-capable media: ${census.hover.length}`);
const byFile = group(census.hover, (x) => x.file);
for (const [f, xs] of Object.entries(byFile).sort((a, b) => b[1].length - a[1].length).slice(0, 24))
  console.log(`  ${f}: ${xs.length}`);
console.log(`\n── cursor census:`);
for (const [k, v] of Object.entries(census.cursor).sort((a, b) => b[1] - a[1])) console.log(`  ${k}: ${v}`);
console.log(`\n── scroll seats (${census.scroll.length}):`);
for (const s of census.scroll.slice(0, 30)) console.log(`  ${s.file}: ${s.prop}=${s.value}`);
console.log(`\n── 100vh non-dvh: ${census.vh.length}`);
for (const v of census.vh.slice(0, 12)) console.log(`  ${v.file}:${v.line}`);
console.log(`\n── ::selection in: ${census.selection.length} files → ${census.selection.slice(0, 8).join(', ') || 'NONE'}`);
console.log(`── prefers-reduced-motion in: ${census.rm.length}/${files.length} files`);
console.log(`── tap-highlight in: ${census.tap.length} files; touch-action in: ${census.touch.length} files`);
console.log(`\n── raw durations (no var): ${census.rawDur.length}`);
const durByFile = group(census.rawDur, (x) => x.file);
for (const [f, xs] of Object.entries(durByFile).sort((a, b) => b[1].length - a[1].length).slice(0, 16))
  console.log(`  ${f}: ${xs.length}`);
console.log(`\n── raw radii (px, no var): ${census.rawRadius.length}`);
for (const r of census.rawRadius.slice(0, 22)) console.log(`  ${r.file}: ${r.decl}`);
console.log(`\n── raw box-shadows (no var): ${census.rawShadow.length}`);
const shByFile = group(census.rawShadow, (x) => x.file);
for (const [f, xs] of Object.entries(shByFile).sort((a, b) => b[1].length - a[1].length).slice(0, 14))
  console.log(`  ${f}: ${xs.length}`);
console.log(`\n── raw font-size (px, no var): ${census.rawFont.length}`);
const fsGroup = group(census.rawFont, (x) => x.decl);
for (const [k, xs] of Object.entries(fsGroup).sort((a, b) => b[1].length - a[1].length).slice(0, 18))
  console.log(`  ${k}: ${xs.length} → ${[...new Set(xs.map((x) => x.file))].slice(0, 5).join(', ')}`);
