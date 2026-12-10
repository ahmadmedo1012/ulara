/**
 * r405 contact-sheet — stack N screenshots into one column image so a
 * visual review reads N screens per image.
 *   npx tsx scripts/art/r405/contact-sheet.mjs out.png a.png b.png ...
 */
import { createRequire } from 'node:module';
import path from 'node:path';

const reqS = createRequire('/home/z/.npm-global/lib/node_modules/sharp/');
const sharp = reqS('sharp');

const [out, ...files] = process.argv.slice(2);
const maxH = Number(process.env.MAXH || 0); // px per part (0 = no crop)
if (!out || files.length === 0) {
  console.error('usage: contact-sheet.mjs OUT.png INPUT... (MAXH=2800 env to crop parts)');
  process.exit(1);
}
const W = 720;
const parts = [];
for (const f of files) {
  let img = sharp(path.resolve(f)).resize({ width: W });
  let buf = await img.png().toBuffer();
  let meta = await sharp(buf).metadata();
  if (maxH && meta.height > maxH) {
    buf = await sharp(buf).extract({ left: 0, top: 0, width: W, height: maxH }).png().toBuffer();
    meta = await sharp(buf).metadata();
  }
  parts.push({ buf, h: meta.height });
}
const H = parts.reduce((a, p) => a + p.h + 8, 0);
const canvas = sharp({
  create: { width: W, height: H, channels: 3, background: { r: 40, g: 40, b: 48 } },
});
let y = 0;
const composites = parts.map((p) => {
  const c = { input: p.buf, left: 0, top: y };
  y += p.h + 8;
  return c;
});
await canvas.composite(composites).png().toFile(path.resolve(out));
console.log(`${out} ← ${files.length} shots, ${W}x${H}`);
