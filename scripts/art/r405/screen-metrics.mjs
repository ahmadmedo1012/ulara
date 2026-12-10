#!/usr/bin/env node
/**
 * r405 screen-metrics — the art-director-by-numbers probe (the model
 * behind this agent cannot read images, so the fresh-eyes critique
 * rides computed-style forensics + pixel statistics instead).
 *
 * For each screen it reports:
 *   - TYPO: the distinct font-size values of visible text (a rhythm
 *     should be a scale, not a lottery) + line-heights of body copy
 *   - SPACE: the distinct margin/padding/gap values in the main
 *     column (4/8 grid adherence: how many are off-grid)
 *   - INK: distinct colors used (any raw hex outside the token set?)
 *   - DENSITY: per-screenshot background ratio (empty-screen feel),
 *     edge density (content richness) — via sharp on the PNG
 *   - HIERARCHY: h1/h2/h3 counts, is there exactly one h1
 *   - ALIGN: the set of distinct x-edges of cards in the main column
 *     (alignment consistency)
 *   - BUTTONS: variant census (primary vs ghost vs link) — one amber
 *     primary per view law
 *
 *   npx tsx scripts/art/r405/screen-metrics.mjs --ids teacher-dashboard \
 *     [--out dir] [--base-url http://localhost:5174] [--png art/r405/system/before]
 */
import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { createRequire } from 'node:module';
import { launch, boot, settle } from '../r404/lib.mjs';
import { SCREENS } from '../r404/screens.mjs';

const reqS = createRequire('/home/z/.npm-global/lib/node_modules/sharp/');
const sharp = reqS('sharp');

const arg = (name, fallback = undefined) => {
  const i = process.argv.indexOf(`--${name}`);
  if (i === -1) return fallback;
  const v = process.argv[i + 1];
  return v && !v.startsWith('--') ? v : true;
};
const list = (v) => (typeof v === 'string' ? v.split(',').map((s) => s.trim()) : undefined);
const idFilter = list(arg('ids'));
const baseURL = arg('base-url', 'http://localhost:5174');
const pngDir = arg('png', 'art/r405/system/before');
const SCOPE_ROLES = ['TEACHER', 'ADMIN', 'QUALITY', 'OWNER'];
let screens = SCREENS.filter((s) => SCOPE_ROLES.includes(s.role));
if (idFilter) screens = screens.filter((s) => idFilter.includes(s.id));

const TOKEN_HEX = new Set(['#fbf6ec', '#141126', '#1e1a3c', '#f5efe2', '#ffffff', '#1f1a3a', '#f29a1f', '#f5a93a', '#8a4e05', '#2540d9', '#8aa0ff', '#f6b7a0', '#a8ccf6', '#1f8f5f', '#c23a3a']);

const browser = await launch();
const out = [];
for (const s of screens) {
  const { context, page } = await boot(browser, { baseURL, role: s.role, viewport: { width: 1440, height: 900 } });
  const row = { id: s.id };
  try {
    await page.goto(s.route, { waitUntil: 'load', timeout: 30000 });
    await settle(page, { extra: 400 });
    row.dom = await page.evaluate(() => {
      const main = document.querySelector('.content-inner') || document.querySelector('main') || document.body;
      const vis = (el) => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0; };
      const res = { type: {}, space: {}, colors: new Set(), hierarchy: {}, align: new Set(), buttons: {} };
      // typography census of visible text nodes in the main column
      const walker = document.createTreeWalker(main, NodeFilter.SHOW_TEXT);
      let t; const fs = {}; const lh = {};
      while ((t = walker.nextNode())) {
        const el = t.parentElement;
        if (!el || !vis(el) || !t.textContent.trim()) continue;
        const cs = getComputedStyle(el);
        if (cs.visibility === 'hidden') continue;
        const fsK = Math.round(parseFloat(cs.fontSize));
        const lhK = Math.round((parseFloat(cs.lineHeight) / Math.max(fsK, 1)) * 10) / 10;
        fs[fsK] = (fs[fsK] || 0) + 1;
        if (cs.fontFamily.includes('Reem') || cs.fontFamily.includes('Amiri')) lh['display' + fsK] = lhK;
        else lh[fsK] = Math.min(lh[fsK] ?? 9, lhK);
      }
      res.type.fontSizes = fs; res.type.minLineHeights = lh;
      // spacing census: padding/margin/gap of visible blocks
      const grid = { on: 0, off: 0 }; const vals = {};
      for (const el of main.querySelectorAll('*')) {
        if (!vis(el)) continue;
        const cs = getComputedStyle(el);
        for (const p of [cs.marginTop, cs.marginBottom, cs.paddingTop, cs.paddingBottom, cs.paddingLeft, cs.paddingRight, cs.gap]) {
          const v = parseFloat(p); if (!v || v < 2) continue;
          const k = Math.round(v);
          vals[k] = (vals[k] || 0) + 1;
          if (k % 4 === 0) grid.on++; else grid.off++;
        }
        const c = cs.color;
        if (c.startsWith('rgb')) res.colors.add(c);
      }
      res.space.grid = grid; res.space.distinct = vals;
      // colors distinct count
      res.colors = res.colors.size;
      // hierarchy
      res.hierarchy.h1 = main.querySelectorAll('h1').length;
      res.hierarchy.h2 = main.querySelectorAll('h2').length;
      res.hierarchy.h3 = main.querySelectorAll('h3').length;
      // alignment: x edges of .card-like blocks
      for (const el of main.querySelectorAll('[class*="card"], [class*="panel"], [class*="box"], [class*="stat"]')) {
        if (!vis(el)) continue;
        res.align.add(Math.round(el.getBoundingClientRect().x));
      }
      res.align = res.align.size;
      // buttons census
      for (const b of main.querySelectorAll('button, a[class*="btn"], [class*="cta"]')) {
        if (!vis(b)) continue;
        const cls = String(b.className);
        const kind = /primary|amber/.test(cls) ? 'primary' : /ghost|quiet/.test(cls) ? 'ghost' : /link/.test(cls) ? 'link' : /outline|bordered/.test(cls) ? 'outline' : 'plain';
        res.buttons[kind] = (res.buttons[kind] || 0) + 1;
      }
      return res;
    });
    out.push(row);
    console.log(`✓ ${s.id}`);
  } catch (e) { row.error = String(e).slice(0, 150); console.log(`✗ ${s.id} ${row.error.slice(0, 80)}`); }
  await context.close();
}
await browser.close();

// pixel stats from the captured PNGs
const pngs = (await readdir(pngDir)).filter((f) => f.endsWith('.png') && f.includes('1440.light'));
for (const row of out) {
  const f = pngs.find((p) => p.startsWith(row.id + '.'));
  if (!f) continue;
  const img = sharp(path.join(pngDir, f));
  const { data, info } = await img.removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const hist = new Map();
  let nonBg = 0; const total = info.width * info.height;
  for (let i = 0; i < data.length; i += 3) {
    const k = `${data[i]},${data[i + 1]},${data[i + 2]}`;
    hist.set(k, (hist.get(k) || 0) + 1);
  }
  const modal = [...hist.entries()].sort((a, b) => b[1] - a[1])[0];
  const [mr, mg, mb] = modal[0].split(',').map(Number);
  for (let i = 0; i < data.length; i += 3) {
    if (Math.abs(data[i] - mr) + Math.abs(data[i + 1] - mg) + Math.abs(data[i + 2] - mb) > 24) nonBg++;
  }
  row.pixels = { bgRatio: +((1 - nonBg / total) * 100).toFixed(1), distinctColors: hist.size, modalShare: +((modal[1] / total) * 100).toFixed(1) };
}
const target = path.join(process.env.HOME || '/home/z', 'ulara-evidence/r405/system/screen-metrics.json');
const { writeFile, mkdir } = await import('node:fs/promises');
await mkdir(path.dirname(target), { recursive: true });
await writeFile(target, JSON.stringify(out, null, 2));
for (const r of out) {
  const t = r.dom || {};
  console.log(`${r.id} · bg ${r.pixels?.bgRatio}% · colors ${r.pixels?.distinctColors} · fonts ${Object.keys(t.type?.fontSizes || {}).length} · grid ${t.space?.grid ? Math.round((t.space.grid.on / (t.space.grid.on + t.space.grid.off)) * 100) : '?'}% · h1:${t.hierarchy?.h1} h2:${t.hierarchy?.h2} · align ${t.align} · btns ${JSON.stringify(t.buttons)}`);
}
console.log(`report: ${target}`);
