#!/usr/bin/env tsx
/**
 * docs/appearance/delta/diff.mts — pixelmatch BEFORE↔AFTER per cell + a
 * one-line human note per route family. Writes DELTA-{after}.md (the
 * visible-delta table) + a tiny JSON summary. Heavy PNGs stay on disk.
 *   npx tsx docs/appearance/delta/diff.mts --label after
 */
import { readFileSync, writeFileSync, readdirSync, existsSync } from 'node:fs';
import { join, dirname, basename } from 'node:path';
import { fileURLToPath } from 'node:url';
/* scratchpad deps (dev-only, never a repo dependency): resolved via
 * createRequire against /tmp/deltatools — ESM ignores NODE_PATH */
import { createRequire } from 'node:module';
const scratch = createRequire('/tmp/deltatools/node_modules/');
const { PNG } = scratch('pngjs') as typeof import('pngjs');
const _pm = scratch('pixelmatch') as { default: typeof import('pixelmatch') } & typeof import('pixelmatch');
const pixelmatch = _pm.default ?? _pm;

const HERE = dirname(fileURLToPath(import.meta.url));
const argv = process.argv.slice(2);
const label = (argv.includes('--label') ? argv[argv.indexOf('--label') + 1] : 'after') as string;
const beforeDir = join(HERE, 'shots-before');
const afterDir = join(HERE, `shots-${label}`);
const rows: { cell: string; pct: string; note: string }[] = [];
let files: string[] = [];
if (existsSync(afterDir)) files = readdirSync(afterDir).filter((f) => f.endsWith('.png'));
for (const f of files) {
  const b = join(beforeDir, f);
  if (!existsSync(b)) { rows.push({ cell: basename(f, '.png'), pct: 'no-before', note: 'baseline missing' }); continue; }
  const a = readFileSync(b); const c = readFileSync(join(afterDir, f));
  const A = PNG.sync.read(a); const B = PNG.sync.read(c);
  if (A.width !== B.width || A.height !== B.height) { rows.push({ cell: basename(f, '.png'), pct: 'dims', note: `${A.width}x${A.height}→${B.width}x${B.height}` }); continue; }
  const d = pixelmatch(new Uint8Array(A.data), new Uint8Array(B.data), null, A.width, A.height, { threshold: 0.1 });
  const pct = ((d / (A.width * A.height)) * 100).toFixed(2) + '%';
  rows.push({ cell: basename(f, '.png'), pct, note: Number(pct.replace('%','')) >= 0.5 ? 'PERCEPTIBLE' : 'below-threshold' });
}
rows.sort((x, y) => parseFloat(y.pct) - parseFloat(x.pct));
const md = [
  `# Visible delta — main(${label}) vs before(main base)`,
  '', '| cell (route-w-theme) | changed pixels | verdict |', '|---|---|---|',
  ...rows.map((r) => `| ${r.cell} | ${r.pct} | ${r.note} |`),
].join('\n') + '\n';
writeFileSync(join(HERE, `DELTA-${label}.md`), md);
writeFileSync(join(HERE, `delta-${label}.json`), JSON.stringify({ label, cells: rows.length, perceptible: rows.filter((r) => r.note === 'PERCEPTIBLE').length }, null, 1));
console.log(`[diff] cells=${rows.length} perceptible=${rows.filter((r) => r.note === 'PERCEPTIBLE').length} → DELTA-${label}.md`);
