/**
 * r405 visual-delta2 — the honest structural-delta gate.
 * Compares before/after at NATURAL size (no resize distortion): counts
 * pixels with ΔRGB > 24 over the shared height band, then adds the
 * grown (new) pixels when the after page is taller. Reports:
 *   overlapPct (changed / shared area) · grownPct (new pixels / after
 *   area) · changedPct (combined structural change / after area).
 * Verdict PASS when changedPct >= min (default 15).
 *
 *   node scripts/art/r405/visual-delta2.mjs --before DIR --after DIR [--min 15] [--only a,b]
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
  const a = sharp(path.join(BEFORE, f)).removeAlpha().raw();
  const b = sharp(path.join(AFTER, f)).removeAlpha().raw();
  const [ma, mb] = [await sharp(path.join(BEFORE, f)).metadata(), await sharp(path.join(AFTER, f)).metadata()];
  const W = Math.min(ma.width, mb.width);
  const H = Math.min(ma.height, mb.height);
  const [ra, rb] = [
    await sharp(path.join(BEFORE, f)).resize(W, H, { fit: 'fill' }).removeAlpha().raw().toBuffer(),
  ];
  // extract raw WITHOUT any resample when width matches the min width:
  // identical-width captures compare row-for-row honestly.
  const bufA = ma.width === W
    ? (await sharp(path.join(BEFORE, f)).extract({ left: 0, top: 0, width: W, height: Math.min(H, ma.height) }).removeAlpha().raw().toBuffer())
    : ra;
  const bufB = mb.width === W
    ? (await sharp(path.join(AFTER, f)).extract({ left: 0, top: 0, width: W, height: Math.min(H, mb.height) }).removeAlpha().raw().toBuffer())
    : rb;
  const n = Math.min(bufA.length, bufB.length);
  let changed = 0;
  for (let i = 0; i < n; i += 3) {
    const d = Math.abs(bufA[i] - bufB[i]) + Math.abs(bufA[i + 1] - bufB[i + 1]) + Math.abs(bufA[i + 2] - bufB[i + 2]);
    if (d > 24) changed += 1;
  }
  const shared = (n / 3);
  const afterArea = mb.width * mb.height;
  const grownPx = Math.max(0, mb.height * mb.width - shared);
  const overlapPct = (changed / shared) * 100;
  const grownPct = (grownPx / afterArea) * 100;
  const changedPct = ((changed + grownPx) / afterArea) * 100;
  rows.push({
    screen: f.replace(/\.png$/, ''),
    before: `${ma.width}x${ma.height}`,
    after: `${mb.width}x${mb.height}`,
    overlapPct: Number(overlapPct.toFixed(2)),
    grownPct: Number(grownPct.toFixed(2)),
    changedPct: Number(changedPct.toFixed(2)),
    verdict: changedPct >= MIN ? 'PASS' : 'FAIL',
  });
}
rows.sort((x, y) => x.screen.localeCompare(y.screen));
const fails = rows.filter((r) => r.verdict === 'FAIL');
console.log(JSON.stringify({ min: MIN, pass: rows.length - fails.length, fail: fails.length, rows }, null, 2));
process.exitCode = fails.length ? 1 : 0;
