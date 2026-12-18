/**
 * build-favicon-ico.mjs — r405 · W5 (ember-public)
 *
 * Renders the ONE favicon source (frontend/public/favicon.svg — the
 * logo-gate's single-source law) into a classic favicon.ico containing
 * 16/32/48 PNG cells (browsers that ignore SVG favicons get the ICO;
 * modern browsers keep the SVG via the <link> order in index.html).
 * Deterministic: same SVG → same ICO bytes.
 *
 *   node scripts/brand/build-favicon-ico.mjs
 */
import { createRequire } from 'node:module';
import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';

import { fileURLToPath } from 'node:url';

// Resolve sharp from this repo's own node_modules (the old /home/z path came
// from a different machine). fileURLToPath, NOT .pathname: the pathname stays
// percent-encoded, so a repo dir with non-ASCII characters resolves wrong.
const reqS = createRequire(new URL('../../package.json', import.meta.url));
const sharp = reqS('sharp');

const ROOT = path.resolve(fileURLToPath(new URL('../..', import.meta.url)));
const SVG = path.join(ROOT, 'frontend/public/favicon.svg');
const OUT = path.join(ROOT, 'frontend/public/favicon.ico');

const SIZES = [16, 32, 48];

const svgBuffer = await readFile(SVG);
const cells = [];
for (const size of SIZES) {
  const png = await sharp(svgBuffer, { density: 384 })
    .resize(size, size)
    .png({ compressionLevel: 9, palette: true })
    .toBuffer();
  cells.push({ size, png });
}

/* ICONDIR: reserved(2) + type(2) + count(2) */
const count = cells.length;
const header = Buffer.alloc(6);
header.writeUInt16LE(0, 0);
header.writeUInt16LE(1, 2);
header.writeUInt16LE(count, 4);

/* ICONDIRENTRY (16 bytes each): w, h, colors, reserved, planes, bpp,
   size, offset */
const entries = Buffer.alloc(16 * count);
const datas = [];
let offset = 6 + 16 * count;
cells.forEach((c, i) => {
  const base = i * 16;
  entries.writeUInt8(c.size === 256 ? 0 : c.size, base);
  entries.writeUInt8(c.size === 256 ? 0 : c.size, base + 1);
  entries.writeUInt8(0, base + 2); // palette
  entries.writeUInt8(0, base + 3); // reserved
  entries.writeUInt16LE(1, base + 4); // planes
  entries.writeUInt16LE(32, base + 6); // bpp
  entries.writeUInt32LE(c.png.length, base + 8);
  entries.writeUInt32LE(offset, base + 12);
  offset += c.png.length;
  datas.push(c.png);
});

await writeFile(OUT, Buffer.concat([header, entries, ...datas]));
console.log(`favicon.ico ← favicon.svg (${SIZES.join('/')}px, ${offset} bytes)`);
