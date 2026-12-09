#!/usr/bin/env node
/**
 * shoot.mjs — r404 public-face screenshot instrument.
 *
 * Captures named routes at one or more sizes, in light/dark, into a
 * directory. Spawns its own Vite dev server when the base URL is not
 * already answering (and kills it on exit), so it can run as one
 * self-contained command.
 *
 * Usage:
 *   node scripts/art/r404/shoot.mjs --routes /,/auth \
 *        --sizes 1440x900,390x844 --themes light,dark \
 *        --out docs/redesign/r404/public/w1/before --tag before
 *
 * Flags:
 *   --routes   comma list (default "/")
 *   --sizes    comma list WxH (default "1440x900,390x844")
 *   --themes   comma list (default "light,dark")
 *   --out      output dir (required in practice)
 *   --tag      suffix tag in the filename (default none)
 *   --base     base URL (default http://127.0.0.1:5199)
 *   --port     port for the spawned vite (default 5199, --strictPort)
 *   --wait     extra selector to wait for (besides body + fonts)
 *   --full     full-page capture (default viewport only)
 *   --rm       emulate prefers-reduced-motion: reduce
 *   --scroll   px to scroll before capture (e.g. 900)
 *   --hash     hash to append to the route (e.g. "#faq")
 */
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { dirname, isAbsolute, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dirname, '..', '..', '..');
const require = createRequire(join(ROOT, 'frontend', 'package.json'));
const { chromium } = require('playwright');

const arg = (n, d) => {
  const i = process.argv.indexOf(`--${n}`);
  return i > -1 && process.argv[i + 1] ? process.argv[i + 1] : d;
};
const flag = (n) => process.argv.includes(`--${n}`);

const ROUTES = (arg('routes', '/')).split(',').map((s) => s.trim()).filter(Boolean);
const SIZES = (arg('sizes', '1440x900,390x844')).split(',').map((s) => s.trim()).filter(Boolean)
  .map((s) => { const [w, h] = s.split('x').map(Number); return { w, h, key: s }; });
const THEMES = (arg('themes', 'light,dark')).split(',').filter(Boolean);
const TAG = arg('tag', '').trim();
const URL_BASE = arg('base', 'http://127.0.0.1:5199');
const PORT = Number(arg('port', '5199'));
const OUT = isAbsolute(arg('out', '.')) ? arg('out', '.') : join(ROOT, arg('out', '.'));
const WAIT_SEL = arg('wait', null);
const RM = flag('rm');
const FULL = flag('full');
const SCROLL = Number(arg('scroll', '0') || '0');
const HASH = arg('hash', null);

const slug = (r) => (r === '/' ? 'home' : r.replace(/^\//, '').replace(/[/?#&=]+/g, '-').replace(/^-+|-+$/g, '')) || 'root';

/* ── server: reuse if answering, else spawn vite and own it ── */
let vite = null;
async function up() {
  for (let i = 0; i < 3; i++) {
    try {
      const res = await fetch(URL_BASE, { signal: AbortSignal.timeout(1500) });
      if (res.ok || res.status < 500) return true;
    } catch { /* not up yet */ }
    if (i < 2) await new Promise((r) => setTimeout(r, 500));
  }
  return false;
}
if (!(await up())) {
  vite = spawn('npx', ['vite', `--port=${PORT}`, '--strictPort', '--host', '127.0.0.1'],
    { cwd: join(ROOT, 'frontend'), stdio: 'ignore', detached: false });
  const t0 = Date.now();
  for (;;) {
    if (await up()) break;
    if (Date.now() - t0 > 90_000) { console.error('shoot: vite never came up'); process.exit(1); }
    await new Promise((r) => setTimeout(r, 600));
  }
}

mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch({ headless: true, args: ['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--no-sandbox'] });
let n = 0;
try {
  for (const theme of THEMES) {
    for (const { w, h, key } of SIZES) {
      const ctx = await browser.newContext({
        viewport: { width: w, height: h },
        deviceScaleFactor: 1,
        reducedMotion: RM ? 'reduce' : 'no-preference',
        isMobile: w <= 430,
        hasTouch: w <= 430,
      });
      await ctx.addInitScript((t) => {
        try {
          localStorage.setItem('ulara-theme', JSON.stringify({ state: { mode: t, modeUpdatedAt: 1 }, version: 2 }));
          sessionStorage.setItem('ulara-intro-skip', '1'); /* the e2e opt-out: never gate on the boot splash */
        } catch { /* private mode */ }
        document.documentElement.setAttribute('data-theme', t);
      }, theme);
      const page = await ctx.newPage();
      for (const route of ROUTES) {
        const url = `${URL_BASE}${route}${HASH ?? ''}`;
        try {
          await page.goto(url, { waitUntil: 'load', timeout: 45_000 });
        } catch (e) {
          console.error(`✗ ${route} (${key}/${theme}): ${e.message.split('\n')[0]}`);
          continue;
        }
        try { await page.evaluate(() => document.fonts.ready); } catch { /* ok */ }
        try { await page.waitForSelector('.mdk-splash', { state: 'detached', timeout: 8000 }); } catch { /* already gone */ }
        if (WAIT_SEL) {
          try { await page.waitForSelector(WAIT_SEL, { timeout: 10_000 }); } catch { /* keep going */ }
        }
        await page.waitForTimeout(700); /* one settle beat; never sleeps > 3s */
        if (SCROLL > 0) {
          await page.evaluate((y) => window.scrollTo({ top: y }), SCROLL);
          await page.waitForTimeout(350);
        }
        const name = `${slug(route)}-${key}-${theme}${TAG ? `-${TAG}` : ''}.png`;
        await page.screenshot({ path: join(OUT, name), fullPage: FULL });
        n += 1;
        console.log(`shot ${name}`);
      }
      await ctx.close();
    }
  }
} finally {
  await browser.close();
  if (vite) { try { vite.kill('SIGTERM'); } catch { /* already gone */ } }
}
console.log(`shoot: ${n} shots → ${OUT}`);
