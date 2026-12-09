#!/usr/bin/env node
/**
 * motion-strip.mjs — r404 motion evidence instrument.
 *
 * Performs one interaction (hover | press | scroll | route | open) on a
 * route, records N frames at a fixed interval into a horizontal film
 * strip PNG, and prints the live getAnimations() inventory (names,
 * durations, easings) as JSON.
 *
 * Usage:
 *   node scripts/art/r404/motion-strip.mjs --route / --size 1440x900 --theme light \
 *        --action hover --selector ".w2-hero-actions a:first-child" \
 *        --frames 10 --interval 90 --out docs/redesign/r404/public/w1/motion-hero.png
 */
import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { dirname, isAbsolute, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dirname, '..', '..', '..');
const require = createRequire(join(ROOT, 'frontend', 'package.json'));
const { chromium } = require('playwright');
const sharp = createRequire(join(ROOT, 'package.json'))('sharp');

const arg = (n, d) => {
  const i = process.argv.indexOf(`--${n}`);
  return i > -1 && process.argv[i + 1] ? process.argv[i + 1] : d;
};
const ROUTE = arg('route', '/');
const SIZE = arg('size', '1440x900');
const [W, H] = SIZE.split('x').map(Number);
const THEME = arg('theme', 'light');
const ACTION = arg('action', 'hover');
const SEL = arg('selector', 'a');
const FRAMES = Math.min(14, Math.max(4, Number(arg('frames', '10'))));
const INTERVAL = Math.max(50, Number(arg('interval', '90')));
const TO = arg('to', '/auth'); /* for action=route */
const OUT = isAbsolute(arg('out', 'motion.png')) ? arg('out', 'motion.png') : join(ROOT, arg('out', 'motion.png'));
const URL_BASE = arg('base', 'http://127.0.0.1:5199');
const PORT = Number(arg('port', '5199'));

let vite = null;
async function up() {
  try { const r = await fetch(URL_BASE, { signal: AbortSignal.timeout(1500) }); return r.status < 500; } catch { return false; }
}
if (!(await up())) {
  vite = spawn('npx', ['vite', `--port=${PORT}`, '--strictPort', '--host', '127.0.0.1'],
    { cwd: join(ROOT, 'frontend'), stdio: 'ignore' });
  const t0 = Date.now();
  while (!(await up())) {
    if (Date.now() - t0 > 90_000) { console.error('motion-strip: vite never came up'); process.exit(1); }
    await new Promise((r) => setTimeout(r, 600));
  }
}

mkdirSync(dirname(OUT), { recursive: true });
const browser = await chromium.launch({ headless: true, args: ['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--no-sandbox'] });
try {
  const ctx = await browser.newContext({ viewport: { width: W, height: H } });
  await ctx.addInitScript((t) => {
    try { localStorage.setItem('ulara-theme', JSON.stringify({ state: { mode: t, modeUpdatedAt: 1 }, version: 2 })); sessionStorage.setItem('ulara-intro-skip', '1'); } catch { /* ok */ }
    document.documentElement.setAttribute('data-theme', t);
  }, THEME);
  const page = await ctx.newPage();
  await page.goto(`${URL_BASE}${ROUTE}`, { waitUntil: 'load', timeout: 45_000 });
  await page.evaluate(() => document.fonts.ready);
  try { await page.waitForSelector('.mdk-splash', { state: 'detached', timeout: 8000 }); } catch { /* already gone */ }
  await page.waitForTimeout(900); /* let entrances settle — we record the interaction, not the load */

  const shots = [];
  if (ACTION === 'hover') {
    const el = page.locator(SEL).first();
    await el.hover();
  } else if (ACTION === 'press') {
    const el = page.locator(SEL).first();
    await el.hover();
    await page.mouse.down();
  } else if (ACTION === 'scroll') {
    await page.evaluate(() => window.scrollTo({ top: 0 }));
    await page.waitForTimeout(150);
  } else if (ACTION === 'route') {
    /* recorded after the click below */
  } else if (ACTION === 'open') {
    await page.click(SEL);
  }
  const t0 = Date.now();
  if (ACTION === 'route') await page.locator(SEL).first().click().catch(() => page.goto(`${URL_BASE}${TO}`));
  else if (ACTION === 'scroll') await page.mouse.wheel(0, 600);
  for (let i = 0; i < FRAMES; i++) {
    shots.push(await page.screenshot());
    await page.waitForTimeout(INTERVAL);
  }
  if (ACTION === 'press') await page.mouse.up();

  /* the animation inventory at mid-record */
  const anims = await page.evaluate(() =>
    Array.from(document.getAnimations({ subtree: true })).map((a) => {
      const t = a.effect?.getTiming?.() ?? {};
      return { name: (a.animationName ?? a.id ?? (a.effect?.target ? `${a.effect.target.tagName.toLowerCase()}` : 'anim')), duration: t.duration, easing: String(t.easing).slice(0, 60) };
    }).slice(0, 40),
  );

  /* compose the strip */
  const TH = Math.round((H / W) * 300); /* thumbnails 300px wide */
  const thumbs = [];
  for (let i = 0; i < shots.length; i++) {
    thumbs.push(await sharp(shots[i]).resize({ width: 300, height: TH }).png().toBuffer());
  }
  const LABEL = 26;
  await sharp({ create: { width: 300 * FRAMES, height: TH + LABEL, channels: 3, background: '#ffffff' } })
    .composite(thumbs.map((buf, i) => ({ input: buf, left: i * 300, top: LABEL })))
    .png({ compressionLevel: 9 })
    .toFile(OUT);
  console.log(JSON.stringify({ tool: 'motion-strip', action: ACTION, route: ROUTE, size: SIZE, theme: THEME, frames: FRAMES, interval: INTERVAL, ms: Date.now() - t0, strip: OUT, animations: anims }, null, 1));
} finally {
  await browser.close();
  if (vite) { try { vite.kill('SIGTERM'); } catch { /* gone */ } }
}
