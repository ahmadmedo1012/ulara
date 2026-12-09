#!/usr/bin/env node
/**
 * visual-delta.mjs — the r404 VISIBLE-DELTA GATE.
 *
 * Compares before/ and after/ screenshot directories (same file names
 * from shoot.mjs). Resizes both to a common width, counts pixels whose
 * channel delta exceeds the threshold, prints one JSON line per screen
 * plus a summary — and exits non-zero when a required screen does not
 * clear its bar (default 15%; screens listed in --hero get 35%).
 *
 * Usage:
 *   node scripts/art/r404/visual-delta.mjs \
 *        --before docs/redesign/r404/public/w1/before \
 *        --after  docs/redesign/r404/public/w1/after \
 *        --hero home-1440x900,home-390x844
 */
import { readdirSync } from 'node:fs';
import { isAbsolute, join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dirname, '..', '..', '..');
const sharp = createRequire(join(ROOT, 'package.json'))('sharp');

const arg = (n, d) => {
  const i = process.argv.indexOf(`--${n}`);
  return i > -1 && process.argv[i + 1] ? process.argv[i + 1] : d;
};
const resolveDir = (p) => (isAbsolute(p) ? p : join(ROOT, p));
const BEFORE = resolveDir(arg('before', ''));
const AFTER = resolveDir(arg('after', ''));
const HERO = new Set((arg('hero', '')).split(',').map((s) => s.replace(/\.png$/, '').trim()).filter(Boolean));
const THRESH = Number(arg('thresh', '15'));
const DELTA = Number(arg('pixdelta', '24'));

if (!BEFORE || !AFTER) { console.error('visual-delta: --before and --after are required'); process.exit(2); }

let names;
try { names = readdirSync(BEFORE).filter((f) => f.endsWith('.png')).sort(); }
catch { console.error(`visual-delta: cannot read ${BEFORE}`); process.exit(2); }

const W = 720; /* compare width */
let failed = 0;
const rows = [];
for (const name of names) {
  const base = name.replace(/\.png$/, '');
  const aPath = join(AFTER, name);
  const bPath = join(BEFORE, name);
  let aBuf;
  try { aBuf = await sharp(aPath).resize({ width: W }).raw().toBuffer({ resolveWithObject: true }); }
  catch { rows.push({ screen: base, error: 'missing after' }); failed += 1; continue; }
  const bBuf = await sharp(bPath).resize({ width: W }).raw().toBuffer({ resolveWithObject: true });
  if (aBuf.info.width !== bBuf.info.width || aBuf.info.height !== bBuf.info.height) {
    /* normalize heights to the min */
    const h = Math.min(aBuf.info.height, bBuf.info.height);
    aBuf = await sharp(aPath).resize({ width: W, height: h }).raw().toBuffer({ resolveWithObject: true });
  }
  const a = aBuf.data, b = bBuf.data, len = a.length;
  let diff = 0;
  for (let i = 0; i < len; i += 4) {
    if (Math.abs(a[i] - b[i]) > DELTA || Math.abs(a[i + 1] - b[i + 1]) > DELTA || Math.abs(a[i + 2] - b[i + 2]) > DELTA) diff++;
  }
  const total = len / 4;
  const pct = +((diff / total) * 100).toFixed(1);
  const bar = HERO.has(base) ? 35 : THRESH;
  const ok = pct >= bar;
  if (!ok) failed += 1;
  rows.push({ screen: base, changedPct: pct, bar, ok });
  console.log(JSON.stringify(rows[rows.length - 1]));
}
console.log(JSON.stringify({ tool: 'visual-delta', screens: rows.length, failed, ok: failed === 0 }));
process.exit(failed === 0 ? 0 : 1);
