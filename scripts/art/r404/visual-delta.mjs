#!/usr/bin/env node
/**
 * r404 visual-delta.mjs — THE GATE. Counts pixels whose ΔRGB > 24 between
 * a "before" and an "after" capture of the same screen (resized to match).
 * Usage:
 *   node scripts/art/r404/visual-delta.mjs --before DIR1 --after DIR2 [--only home,auth]
 * Prints JSON: [{screen, beforePx, afterPx, changedPct, verdict}]
 * Verdict: pass if changedPct >= min (default 15; use --min 35 for the hero).
 */
import { readdir } from 'node:fs/promises';
import path from 'node:path';
import { createRequire } from 'node:module';

const reqS = createRequire('/home/z/.npm-global/lib/node_modules/sharp/');
const sharp = reqS('sharp');

const arg = (k, d = '') => {
  const m = process.argv.find((a) => a.startsWith(`--${k}=`));
  if (m) return m.slice(k.length + 3);
  const i = process.argv.indexOf(`--${k}`);
  return i >= 0 && i + 1 < process.argv.length ? process.argv[i + 1] : d;
};
const BEFORE = arg('before');
const AFTER = arg('after');
const ONLY = arg('only', '').split(',').filter(Boolean);
const MIN = parseFloat(arg('min', '15'));

const list = async (dir) => (await readdir(dir)).filter((f) => f.endsWith('.png'));
const [bFiles, aFiles] = await Promise.all([list(BEFORE), list(AFTER)]);
const pairs = bFiles.filter((f) => aFiles.includes(f) && (!ONLY.length || ONLY.some((o) => f.startsWith(o))));

const rows = [];
for (const f of pairs) {
  const screen = f.replace(/\.png$/, '');
  const a = sharp(path.join(BEFORE, f));
  const b = sharp(path.join(AFTER, f));
  const [metaA, metaB] = [await a.metadata(), await b.metadata()];
  const W = Math.min(metaA.width, metaB.width);
  const H = Math.min(metaA.height, metaB.height);
  const [ra, rb] = await Promise.all([
    a.resize(W, H, { fit: 'fill' }).removeAlpha().raw().toBuffer(),
    b.resize(W, H, { fit: 'fill' }).removeAlpha().raw().toBuffer(),
  ]);
  let changed = 0;
  const total = W * H;
  for (let i = 0; i < ra.length; i += 3) {
    const d = Math.abs(ra[i] - rb[i]) + Math.abs(ra[i + 1] - rb[i + 1]) + Math.abs(ra[i + 2] - rb[i + 2]);
    if (d > 24) changed += 1;
  }
  const changedPct = (changed / total) * 100;
  rows.push({
    screen,
    beforePx: `${metaA.width}x${metaA.height}`,
    afterPx: `${metaB.width}x${metaB.height}`,
    changedPct: Number(changedPct.toFixed(2)),
    verdict: changedPct >= MIN ? 'PASS' : 'FAIL',
  });
}
rows.sort((x, y) => x.screen.localeCompare(y.screen));
const fails = rows.filter((r) => r.verdict === 'FAIL');
console.log(JSON.stringify({ min: MIN, pass: rows.length - fails.length, fail: fails.length, rows }, null, 2));
process.exitCode = fails.length ? 1 : 0;
