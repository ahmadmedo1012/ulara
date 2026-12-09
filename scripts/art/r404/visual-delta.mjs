/**
 * r404 visual-delta — the visible-change gate. Compares every
 * matching pair of PNGs in two capture directories (before/after
 * atlases from shoot.mjs) pixel-by-pixel in a headless Chromium
 * canvas (no native deps): a pixel counts as changed when its ΔRGB
 * per-channel distance exceeds 24. Screens are compared at their
 * native viewport size; a size mismatch normalizes to the smaller
 * pair.
 *
 *   npx tsx scripts/art/r404/visual-delta.mjs \
 *     --before ../../art/r404/before --after ../../art/r404/after \
 *     [--ids student-dashboard,admin-dashboard] [--min 15] [--pair a.png,b.png]
 *
 * Prints one JSON object per line {screen, changedPct} + a summary;
 * exit 1 when any screen lands below --min (default 15 — the r404
 * gate; the landing hero's 35 belongs to the other agent's scope).
 */
import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { chromium } from '@playwright/test';

function arg(name, fallback = undefined) {
  const i = process.argv.indexOf(`--${name}`);
  if (i === -1) return fallback;
  const v = process.argv[i + 1];
  return v && !v.startsWith('--') ? v : true;
}
const list = (v) => (typeof v === 'string' ? v.split(',').map((s) => s.trim()) : undefined);

const beforeDir = path.resolve(arg('before', 'art/r404/before'));
const afterDir = path.resolve(arg('after', 'art/r404/after'));
const idFilter = list(arg('ids'));
const min = Number(arg('min', 15));

const pairs = [];
if (arg('pair')) {
  const [a, b] = String(arg('pair')).split(',').map((p) => p.trim());
  pairs.push({ name: path.basename(a, '.png'), a: path.resolve(a), b: path.resolve(b) });
} else {
  const after = new Set(await readdir(afterDir));
  for (const f of await readdir(beforeDir)) {
    if (!f.endsWith('.png') || !after.has(f)) continue;
    if (idFilter && !idFilter.some((id) => f.startsWith(`${id}.`))) continue;
    pairs.push({ name: f.replace(/\.png$/, ''), a: path.join(beforeDir, f), b: path.join(afterDir, f) });
  }
}

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 800, height: 600 } });
await page.goto('about:blank');

async function readDataUrl(file) {
  return `data:image/png;base64,${(await readFile(file)).toString('base64')}`;
}

const results = [];
for (const pair of pairs) {
  const changedPct = await page.evaluate(
    async ([aUrl, bUrl]) => {
      const load = (src) => new Promise((resolve, reject) => {
        const img = new Image();
        img.onload = () => resolve(img);
        img.onerror = () => reject(new Error('decode failed'));
        img.src = src;
      });
      const [a, b] = await Promise.all([load(aUrl), load(bUrl)]);
      const w = Math.min(a.naturalWidth, b.naturalWidth);
      const h = Math.min(a.naturalHeight, b.naturalHeight);
      if (w === 0 || h === 0) return -1;
      const ca = new OffscreenCanvas(w, h);
      const cb = new OffscreenCanvas(w, h);
      const xa = ca.getContext('2d', { willReadFrequently: true });
      const xb = cb.getContext('2d', { willReadFrequently: true });
      xa.drawImage(a, 0, 0, w, h);
      xb.drawImage(b, 0, 0, w, h);
      const da = xa.getImageData(0, 0, w, h).data;
      const db = xb.getImageData(0, 0, w, h).data;
      let changed = 0;
      for (let i = 0; i < da.length; i += 4) {
        const d =
          Math.abs(da[i] - db[i]) + Math.abs(da[i + 1] - db[i + 1]) + Math.abs(da[i + 2] - db[i + 2]);
        if (d / 3 > 24) changed++;
      }
      return (changed * 100) / (w * h);
    },
    [await readDataUrl(pair.a), await readDataUrl(pair.b)],
  );
  results.push({ screen: pair.name, changedPct: Math.round(changedPct * 10) / 10 });
  console.log(JSON.stringify(results.at(-1)));
}
await browser.close();

const under = results.filter((r) => r.changedPct < min);
console.log(
  `\ndelta: ${results.length} pairs · ${results.length - under.length}/${results.length} ≥ ${min}%` +
    (under.length ? ` · UNDER: ${under.map((u) => `${u.screen} ${u.changedPct}%`).join(', ')}` : ''),
);
process.exit(under.length > 0 ? 1 : 0);
