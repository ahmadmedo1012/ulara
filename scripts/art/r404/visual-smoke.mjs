#!/usr/bin/env node
/**
 * visual-smoke.mjs — the r404 pixel-truth smoke gate.
 *
 * For every route×size×theme: the page must not be blank (>= 3% of
 * pixels differ from the modal colour), the primary CTAs must be
 * hittable (elementFromPoint at their centre returns the link or a
 * descendant/ancestor of it), and the console must stay error-free.
 * Prints one JSON line per screen; exits non-zero on any failure.
 *
 * Usage:
 *   node scripts/art/r404/visual-smoke.mjs --routes / --sizes 1440x900,390x844 \
 *        --themes light,dark [--ctas ".w2-header-cta,.w2-hero-actions a"]
 */
import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dirname, '..', '..', '..');
const require = createRequire(join(ROOT, 'frontend', 'package.json'));
const { chromium } = require('playwright');
const createSharp = () => createRequire(join(ROOT, 'package.json'))('sharp');

const arg = (n, d) => {
  const i = process.argv.indexOf(`--${n}`);
  return i > -1 && process.argv[i + 1] ? process.argv[i + 1] : d;
};
const ROUTES = (arg('routes', '/')).split(',').filter(Boolean);
const SIZES = (arg('sizes', '1440x900,390x844')).split(',').filter(Boolean)
  .map((s) => { const [w, h] = s.split('x').map(Number); return { w, h, key: s }; });
const THEMES = (arg('themes', 'light')).split(',').filter(Boolean);
const CTAS = arg('ctas', null);
const URL_BASE = arg('base', 'http://127.0.0.1:5199');
const PORT = Number(arg('port', '5199'));
const slug = (r) => (r === '/' ? 'home' : r.replace(/^\//, '').replace(/[/?#&=]+/g, '-'));
const AUTO_CTAS = [
  'a.w2-header-cta', 'a.w2-btn--primary', 'a.w2-btn--accent', 'a.w2-sticky-cta',
  'a[href*="/auth/register"]', 'a[href*="register"]',
].join(',');

/* reuse the server if answering, else spawn vite */
let vite = null;
async function up() {
  try { const r = await fetch(URL_BASE, { signal: AbortSignal.timeout(1500) }); return r.status < 500; } catch { return false; }
}
if (!(await up())) {
  vite = spawn('npx', ['vite', `--port=${PORT}`, '--strictPort', '--host', '127.0.0.1'],
    { cwd: join(ROOT, 'frontend'), stdio: 'ignore' });
  const t0 = Date.now();
  while (!(await up())) {
    if (Date.now() - t0 > 90_000) { console.error('visual-smoke: vite never came up'); process.exit(1); }
    await new Promise((r) => setTimeout(r, 600));
  }
}

const sharp = createSharp();
const browser = await chromium.launch({ headless: true, args: ['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--no-sandbox'] });
let failed = 0;
try {
  for (const theme of THEMES) {
    for (const { w, h, key } of SIZES) {
      const ctx = await browser.newContext({ viewport: { width: w, height: h }, isMobile: w <= 430, hasTouch: w <= 430 });
      await ctx.addInitScript((t) => {
        try { localStorage.setItem('ulara-theme', JSON.stringify({ state: { mode: t, modeUpdatedAt: 1 }, version: 2 })); sessionStorage.setItem('ulara-intro-skip', '1'); } catch { /* ok */ }
        document.documentElement.setAttribute('data-theme', t);
      }, theme);
      const page = await ctx.newPage();
      const errors = [];
      page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text().slice(0, 160)); });
      page.on('pageerror', (e) => errors.push(String(e).slice(0, 160)));
      for (const route of ROUTES) {
        errors.length = 0;
        try { await page.goto(`${URL_BASE}${route}`, { waitUntil: 'load', timeout: 45_000 }); }
        catch (e) { console.log(JSON.stringify({ screen: `${slug(route)}-${key}-${theme}`, ok: false, error: e.message.split('\n')[0] })); failed++; continue; }
        try { await page.evaluate(() => document.fonts.ready); } catch { /* ok */ }
        try { await page.waitForSelector('.mdk-splash', { state: 'detached', timeout: 8000 }); } catch { /* already gone */ }
        await page.waitForTimeout(700);
        /* blank check from the actual pixels */
        const buf = await page.screenshot();
        const { data, info } = await sharp(buf).resize({ width: 360 }).raw().toBuffer({ resolveWithObject: true });
        const counts = new Map();
        for (let i = 0; i < data.length; i += 4) {
          const k = (data[i] >> 4) * 256 + (data[i + 1] >> 4) * 16 + (data[i + 2] >> 4);
          counts.set(k, (counts.get(k) ?? 0) + 1);
        }
        let modal = 0;
        for (const v of counts.values()) if (v > modal) modal = v;
        const modalPct = +((modal / (info.width * info.height)) * 100).toFixed(1);
        const notBlank = modalPct < 97;
        /* CTA hit-test at centre */
        const hits = [];
        for (const s of (CTAS ?? AUTO_CTAS).split(',')) {
          const els = await page.locator(s).all();
          for (let i = 0; i < Math.min(els.length, 3); i++) {
            const loc = els[i];
            try {
              const box = await loc.boundingBox();
              if (!box || box.width < 2 || box.height < 2) continue;
              /* intentionally-hidden doors (sticky CTA before the fold, collapsed
                 sheets) are not gates — skip pointer-events:none / opacity 0 */
              const active = await loc.evaluate((el) => {
                const cs = getComputedStyle(el);
                return cs.pointerEvents !== 'none' && Number(cs.opacity) > 0.05 && cs.visibility !== 'hidden';
              });
              if (!active) continue;
              const inView = box.y > -2 && box.y + box.height < page.viewportSize().height + 2;
              if (!inView) {
                await loc.evaluate((el) => el.scrollIntoView({ block: 'center' })).catch(() => undefined);
                await page.waitForTimeout(300);
              }
              const box2 = (await loc.boundingBox()) ?? box;
              const cx = box2.x + box2.width / 2;
              const cy = Math.min(Math.max(box2.y + box2.height / 2, 8), page.viewportSize().height - 8);
              /* mark the target, then ask the DOM once: does the element at
                 the point sit inside the marked subtree? */
              const mark = `r404-probe-${Date.now()}-${hits.length}`;
              await loc.evaluate((el, m) => el.setAttribute('data-probe', m), mark).catch(() => undefined);
              const probe = await page.evaluate(({ x, y, m }) => {
                const at = document.elementFromPoint(x, y);
                const marked = document.querySelector(`[data-probe="${m}"]`);
                return {
                  good: !!at && !!at.closest(`[data-probe="${m}"]`),
                  at: at ? `${at.tagName}.${String(at.className).slice(0, 40)}` : null,
                  marked: marked ? `${marked.tagName}.${String(marked.className).slice(0, 30)}` : null,
                  anyProbe: document.querySelectorAll('[data-probe]').length,
                  vw: `${window.innerWidth}x${window.innerHeight}`, scrollY: window.scrollY,
                };
              }, { x: cx, y: cy, m: mark }).catch((e) => ({ good: false, err: String(e).slice(0, 150) }));
              if (!probe.good) console.error('  MISS', JSON.stringify({ sel: s, cx, cy, ...probe }));
              const hit = probe.good;
              await loc.evaluate((el) => el.removeAttribute('data-probe'), undefined).catch(() => undefined);
              hits.push({ sel: s, hit });
            } catch (err) { console.error('  ELEM-ERR', s, String(err).slice(0, 200)); hits.push({ sel: s, hit: false }); }
          }
        }
        const ctaOk = hits.length === 0 ? null : hits.every((x) => x.hit);
        if (ctaOk === false) console.error('  failing CTAs:', JSON.stringify(hits.filter((x) => !x.hit)));
        const ok = notBlank && (ctaOk !== false) && errors.length === 0;
        if (!ok) failed++;
        console.log(JSON.stringify({ screen: `${slug(route)}-${key}-${theme}`, notBlank, modalPct, ctaOk, ctaTested: hits.length, consoleErrors: errors.length, ok }));
      }
      await ctx.close();
    }
  }
} finally {
  await browser.close();
  if (vite) { try { vite.kill('SIGTERM'); } catch { /* gone */ } }
}
console.log(JSON.stringify({ tool: 'visual-smoke', failed, ok: failed === 0 }));
process.exit(failed === 0 ? 0 : 1);
