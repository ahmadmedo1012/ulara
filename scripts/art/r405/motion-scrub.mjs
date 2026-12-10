#!/usr/bin/env node
/**
 * r405 motion-scrub — the story band's scroll filmstrip (ember-landing).
 * Guest boot → `/` → sweep the journey pin's travel in N frames → one
 * stitched strip PNG + a frame-by-frame PNG set. Evidence for W2's
 * before → after choreography (reviewable in the PR without video).
 *
 *   npx tsx scripts/art/r405/motion-scrub.mjs \
 *     [--frames 10] [--viewport 1440|390] [--theme light] \
 *     [--out ~/ulara-evidence/r405/landing/motion]
 */
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import { createRequire } from 'node:module';
import { homedir } from 'node:os';

import { launch, bootGuest, settle } from './public-lib.mjs';

const reqS = createRequire('/home/z/.npm-global/lib/node_modules/sharp/');
const sharp = reqS('sharp');

function arg(name, fallback = undefined) {
  const i = process.argv.indexOf(`--${name}`);
  if (i === -1) return fallback;
  const v = process.argv[i + 1];
  return v && !v.startsWith('--') ? v : true;
}

const frames = Math.max(4, Math.min(14, Number(arg('frames', 10))));
const vpName = String(arg('viewport', '1440'));
const theme = arg('theme', 'light');
const out = path.resolve(String(arg('out', path.join(homedir(), 'ulara-evidence/r405/landing/motion'))).replace('~', homedir()));
const vp = vpName === '390' ? { width: 390, height: 844 } : { width: 1440, height: 900 };

const browser = await launch();
try {
  const { context, page } = await bootGuest(browser, { theme, viewport: vp });
  await page.goto('/', { waitUntil: 'load', timeout: 30000 });
  await settle(page, { extra: 600 });

  const travel = await page.evaluate(() => {
    const el = document.querySelector('.w2-story-track');
    if (!el) return null;
    el.scrollIntoView({ block: 'start' });
    const t = el.getBoundingClientRect().height - window.innerHeight;
    return t > 60 ? t : 0;
  });
  if (!travel) throw new Error('no pin travel found (track?)');

  const startY = await page.evaluate(() => window.scrollY);
  await mkdir(out, { recursive: true });
  const parts = [];
  for (let i = 0; i < frames; i++) {
    const p = i / (frames - 1);
    await page.evaluate(({ y }) => { window.scrollTo(0, y); }, { y: startY + travel * p });
    await page.waitForTimeout(420);
    const buf = await page.screenshot({ animations: 'disabled', timeout: 15000 });
    await sharp(buf).png().toFile(path.join(out, `frame-${String(i).padStart(2, '0')}.png`));
    parts.push(buf);
  }

  /* the strip: frames side by side with hairline separators */
  const metas = await Promise.all(parts.map((b) => sharp(b).metadata()));
  const W = Math.min(...metas.map((m) => m.width));
  const H = Math.min(...metas.map((m) => m.height));
  const GAP = 6;
  const strip = sharp({
    create: {
      width: W * frames + GAP * (frames - 1),
      height: H,
      channels: 3,
      background: { r: 30, g: 26, b: 60 },
    },
  });
  const composites = parts.map((b, i) => ({
    input: b,
    left: i * (W + GAP),
    top: 0,
  }));
  await strip.composite(composites).png({ compressionLevel: 8 }).toFile(path.join(out, `scrub.${vpName}.${theme}.png`));
  console.log(`✓ ${frames} frames → ${out}/scrub.${vpName}.${theme}.png`);
  await context.close();
} finally {
  await browser.close();
}
