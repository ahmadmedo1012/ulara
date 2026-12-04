#!/usr/bin/env node
/**
 * css-census.mjs — r393 W1 · the craft census.
 *
 * Extends the css-counts ratchet idea: inventories the ACTUAL values the
 * shipped sheets use, per axis, so duplicates collapse into existing
 * token seats instead of growing new ones. Static scan, comment-stripped,
 * resolved one hop (var(--x) → its tokens.css/tokens.generated.css
 * definition) so aliased seats read as their resolved value.
 *
 * Axes:
 *   fontSize   — every font-size declaration, resolved.
 *   radius     — every border-radius / radius-bearing shorthand value.
 *   shadow     — every box-shadow value (normalised: spaces collapsed).
 *   controlH   — block-size / min-block-size / height raw px ≤ 72px
 *                (the control-height census; 44px floor family).
 *   iconBox    — inline-size/block-size raw px in {12..40} on icon-ish
 *                selectors (classes matching /icon|glyph|ico\b|avatar/).
 *   colors     — distinct color/background/border values incl. raw hex.
 *
 * Usage: node scripts/gates/css-census.mjs [--json PATH] [--md PATH]
 */
import { readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { basename, dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'frontend', 'src', 'styles');
const TOKEN_FILES = new Set(['tokens.css', 'tokens.generated.css', 'unified-parity.css']);

const strip = (s) => s.replace(/\/\*[\s\S]*?\*\//g, '');
const files = [];
(function walk(d) {
  for (const e of readdirSync(d)) {
    const p = join(d, e);
    if (statSync(p).isDirectory()) walk(p);
    else if (e.endsWith('.css')) files.push(p);
  }
})(ROOT);

/* one-hop var resolution from the token sources */
const varDefs = new Map();
for (const f of files) {
  if (!TOKEN_FILES.has(basename(f))) continue;
  const src = strip(readFileSync(f, 'utf8'));
  for (const m of src.matchAll(/(--[a-z0-9-]+)\s*:\s*([^;]+);/gi)) {
    if (!varDefs.has(m[1])) varDefs.set(m[1], m[2].trim());
  }
}
const resolve = (v) => {
  let out = v.trim();
  for (let i = 0; i < 6; i += 1) {
    const m = out.match(/var\((--[\w-]+)\)/);
    if (!m) break;
    const def = varDefs.get(m[1]);
    if (!def) return out.replace(m[0], '').trim(); // unknown var: drop
    out = out.replace(m[0], def);
  }
  return out.replace(/\s+/g, ' ').trim();
};

const buckets = {
  fontSize: new Map(),
  radius: new Map(),
  shadow: new Map(),
  controlH: new Map(),
  iconBox: new Map(),
};

const add = (map, key, file, prop) => {
  const e = map.get(key) || { count: 0, seats: new Set(), props: new Set() };
  e.count += 1;
  e.seats.add(file);
  e.props.add(prop);
  map.set(key, e);
};

for (const f of files) {
  const rel = basename(relative(ROOT, f));
  const src = strip(readFileSync(f, 'utf8'));
  /* declarations */
  for (const m of src.matchAll(/([a-z-]+)\s*:\s*([^;{}]+)[;}]/g)) {
    const prop = m[1].toLowerCase();
    const rawVal = m[2].trim();
    if (prop === 'font-size') {
      add(buckets.fontSize, resolve(rawVal), rel, prop);
    } else if (prop === 'border-radius' || prop === 'border-start-start-radius' || prop === 'border-end-end-radius') {
      add(buckets.radius, resolve(rawVal), rel, prop);
    } else if (prop === 'box-shadow') {
      const norm = resolve(rawVal).replace(/\s*,\s*/g, ' , ').toLowerCase();
      add(buckets.shadow, norm.slice(0, 120), rel, prop);
    } else if (prop === 'block-size' || prop === 'min-block-size' || prop === 'height') {
      const r = resolve(rawVal);
      const px = r.match(/^(\d+(?:\.\d+)?)px$/);
      if (px && Number(px[1]) <= 72 && Number(px[1]) >= 24) {
        add(buckets.controlH, `${px[1]}px`, rel, prop);
      }
    } else if (prop === 'inline-size' || prop === 'width') {
      const r = resolve(rawVal);
      const px = r.match(/^(\d+(?:\.\d+)?)px$/);
      if (px && [12, 14, 16, 18, 20, 22, 24, 28, 32, 36, 40].includes(Number(px[1]))) {
        /* only count on icon-ish class names (static approximation) */
        const sel = src.slice(Math.max(0, m.index - 220), m.index);
        const lastSel = sel.match(/([^{}]+)\{/g);
        const cls = lastSel ? lastSel[lastSel.length - 1] : '';
        if (/icon|glyph|ico\b|badge|avatar|dot|mark/i.test(cls)) {
          add(buckets.iconBox, `${px[1]}px`, rel, prop);
        }
      }
    }
  }
}

const out = {};
for (const [k, map] of Object.entries(buckets)) {
  out[k] = {
    distinct: map.size,
    values: [...map.entries()]
      .sort((a, b) => b[1].count - a[1].count)
      .map(([v, e]) => ({ value: v, count: e.count, files: [...e.seats].sort() }))
      .slice(0, 40),
  };
}
out._meta = { files: files.length, varSeats: varDefs.size };

const arg = process.argv[2] || '';
if (arg === '--json') {
  writeFileSync(process.argv[3] || 'census.json', JSON.stringify(out, null, 1));
} else {
  console.log(JSON.stringify({ fontSize: out.fontSize.distinct, radius: out.radius.distinct, shadow: out.shadow.distinct, controlH: out.controlH.distinct, iconBox: out.iconBox.distinct }, null, 0));
  for (const k of ['fontSize', 'radius', 'shadow', 'controlH', 'iconBox']) {
    console.log(`\n== ${k} (${out[k].distinct}) ==`);
    for (const v of out[k].values.slice(0, 18)) console.log(`  ${String(v.count).padStart(4)}x  ${v.value.slice(0, 84)}  [${v.files.slice(0, 4).join(',')}]`);
  }
}
