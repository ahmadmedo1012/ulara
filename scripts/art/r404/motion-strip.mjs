#!/usr/bin/env node
/**
 * r404 motion-strip.mjs — records a 1–2 s interaction into an 8–12 frame
 * strip + the getAnimations() census, so motion is reviewable as pixels.
 * Usage:
 *   node scripts/art/r404/motion-strip.mjs --url http://localhost:5179/ \
 *        --action hover:.w2-btn--accent --frames 10 --interval 140 --out DIR
 * Actions: hover:SEL · click:SEL · scroll:Y · load
 */
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { createRequire } from 'node:module';

const req = createRequire('/home/z/my-project/ulara/package.json');
const { chromium } = req('playwright');

const arg = (k, d = '') => {
  const m = process.argv.find((a) => a.startsWith(`--${k}=`));
  if (m) return m.slice(k.length + 3);
  const i = process.argv.indexOf(`--${k}`);
  return i >= 0 && i + 1 < process.argv.length ? process.argv[i + 1] : d;
};
const URL_ = arg('url', 'http://localhost:5179/');
const ACTION = arg('action', 'load');
const FRAMES = parseInt(arg('frames', '10'), 10);
const STEP = parseInt(arg('interval', '140'), 10);
const OUT = arg('out', '/home/z/my-project/art/r404/motion');
const [W, H] = arg('viewport', '1440x900').split('x').map(Number);

await mkdir(OUT, { recursive: true });
const browser = await chromium.launch({ args: ['--no-sandbox'] });
const page = await browser.newPage({ viewport: { width: W, height: H } });
await page.goto(URL_, { waitUntil: 'networkidle', timeout: 20000 }).catch(() => {});
await page.evaluate(() => document.fonts?.ready).catch(() => {});
await page.waitForTimeout(300);

const animsBefore = await page.evaluate(() =>
  document.getAnimations().slice(0, 40).map((a) => ({
    name: a.animationName ?? a.id ?? 'transition',
    dur: a.effect?.getTiming?.().duration ?? null,
    play: a.playState,
  })),
);

const [kind, sel] = ACTION.split(/:(.+)/);
if (kind === 'hover') await page.hover(sel, { timeout: 3000 }).catch(() => {});
if (kind === 'click') await page.click(sel, { timeout: 3000 }).catch(() => {});
if (kind === 'scroll') await page.evaluate((y) => window.scrollTo({ top: y, behavior: 'instant' }), Number(sel));

for (let i = 0; i < FRAMES; i += 1) {
  await page.screenshot({ path: path.join(OUT, `f${String(i).padStart(2, '0')}.png`) });
  await page.waitForTimeout(STEP);
}
const animsAfter = await page.evaluate(() =>
  document.getAnimations().slice(0, 40).map((a) => ({
    name: a.animationName ?? a.id ?? 'transition',
    dur: a.effect?.getTiming?.().duration ?? null,
    play: a.playState,
  })),
);
await writeFile(path.join(OUT, 'anims.json'), JSON.stringify({ before: animsBefore, after: animsAfter }, null, 2));
await browser.close();
console.log(JSON.stringify({ frames: FRAMES, stepMs: STEP, action: kind, target: sel ?? '(page)' }));
