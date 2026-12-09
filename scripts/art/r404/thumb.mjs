/**
 * r404 thumbs — compress before/after pairs into small WebP
 * side-by-side plates for the PR body (≤60KB each, ≤12 per wave; the
 * task's evidence budget). Runs the composition inside a headless
 * Chromium canvas — no native image deps.
 *
 *   npx tsx scripts/art/r404/thumb.mjs \
 *     --before ../../art/r404/before --after ../../art/r404/after \
 *     --ids student-dashboard.1440.light,... --out docs/redesign/r404/app/w1
 */
import { chromium } from '@playwright/test';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';

function arg(name, fallback = undefined) {
  const i = process.argv.indexOf(`--${name}`);
  if (i === -1) return fallback;
  const v = process.argv[i + 1];
  return v && !v.startsWith('--') ? v : true;
}

const beforeDir = path.resolve(arg('before', 'art/r404/before'));
const afterDir = path.resolve(arg('after', 'art/r404/after'));
const outDir = path.resolve(arg('out', 'docs/redesign/r404/app/w1'));
const ids = String(arg('ids', '')).split(',').map((s) => s.trim()).filter(Boolean);

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 800, height: 600 } });
await page.goto('about:blank');

const read = async (f) => `data:image/png;base64,${(await readFile(f)).toString('base64')}`;
const results = [];
for (const id of ids) {
  const file = `${id}.png`;
  const aUrl = await read(path.join(beforeDir, file)).catch(() => null);
  const bUrl = await read(path.join(afterDir, file)).catch(() => null);
  if (!aUrl || !bUrl) { console.log(`skip ${id} (missing side)`); continue; }
  const webp = await page.evaluate(
    async ([a, b]) => {
      const load = (src) => new Promise((resolve, reject) => {
        const i = new Image(); i.onload = () => resolve(i); i.onerror = reject; i.src = src;
      });
      const [ia, ib] = await Promise.all([load(a), load(b)]);
      // normalize each to 700×438, stack LTR: before | after
      const w = 700, h = Math.round((700 / ia.naturalWidth) * ia.naturalHeight);
      const c = document.createElement('canvas');
      c.width = w * 2 + 8; c.height = h;
      const x = c.getContext('2d');
      x.fillStyle = '#1E1A3C';
      x.fillRect(0, 0, c.width, c.height);
      x.drawImage(ia, 0, 0, w, h);
      x.drawImage(ib, w + 8, 0, w, h);
      let q = 0.72;
      let data = c.toDataURL('image/webp', q);
      // stay under the byte budget
      while (data.length * 0.75 > 60_000 && q > 0.3) {
        q -= 0.08;
        data = c.toDataURL('image/webp', q);
      }
      return data.split(',')[1];
    },
    [aUrl, bUrl],
  );
  const buf = Buffer.from(webp, 'base64');
  await mkdir(outDir, { recursive: true });
  const out = path.join(outDir, `${id}.webp`);
  await writeFile(out, buf);
  results.push({ id, kb: Math.round(buf.length / 1024) });
  console.log(`✓ ${out} · ${Math.round(buf.length / 1024)}KB`);
}
await browser.close();
const over = results.filter((r) => r.kb > 60);
console.log(`thumbs: ${results.length} plates, ${over.length} over budget`);
process.exit(over.length > 0 || results.length === 0 ? 1 : 0);
