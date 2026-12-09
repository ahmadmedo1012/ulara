#!/usr/bin/env node
/**
 * r404 visual-smoke.mjs — pixels are the truth. Per screen:
 *  · not blank: ≥ 3 % of pixels differ from the modal colour;
 *  · primary CTAs are hit-testable at their centre (elementFromPoint);
 *  · no console errors.
 * Usage:
 *   node scripts/art/r404/visual-smoke.mjs --base http://localhost:5179 \
 *        --only home,auth --viewport 1440x900 [--theme dark] [--out DIR]
 */
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { createRequire } from 'node:module';

const reqP = createRequire('/home/z/my-project/ulara/package.json');
const reqS = createRequire('/home/z/.npm-global/lib/node_modules/sharp/');
const { chromium } = reqP('playwright');
const sharp = reqS('sharp');

const arg = (k, d = '') => {
  const m = process.argv.find((a) => a.startsWith(`--${k}=`));
  if (m) return m.slice(k.length + 3);
  const i = process.argv.indexOf(`--${k}`);
  return i >= 0 && i + 1 < process.argv.length ? process.argv[i + 1] : d;
};
const BASE = arg('base', 'http://localhost:5179');
const ONLY = arg('only', '').split(',').filter(Boolean);
const [W, H] = arg('viewport', '1440x900').split('x').map(Number);
const THEME = arg('theme', 'light');
const OUT = arg('out', '/home/z/my-project/art/r404/smoke');

const ROUTES = {
  home: '/', about: '/about', help: '/help', contact: '/contact',
  app: '/app', universities: '/universities', features: '/features',
  campus: '/campus', capabilities: '/capabilities', vision: '/vision',
  competitions: '/competitions', colleges: '/colleges',
  'legal-privacy': '/legal/privacy', 'legal-terms': '/legal/terms',
  auth: '/auth', register: '/auth/register', forgot: '/auth/forgot-password',
  'err-404': '/404', 'err-403': '/403', 'err-500': '/500',
  maintenance: '/maintenance', brand: '/__brand', plates: '/__plates',
};

const CTA_SEL = [
  '.w2-btn--accent', '.w2-btn--primary', 'a.w2-btn', '[data-cta]',
  'button[type="submit"]', 'a[href*="/auth/register"]',
].join(', ');

async function smoke(page, name, route) {
  const errors = [];
  const onErr = (m) => errors.push(String(m?.text ?? m).slice(0, 160));
  page.on('console', (msg) => { if (msg.type() === 'error') onErr(msg); });
  page.on('pageerror', onErr);
  let ok = true;
  try {
    await page.goto(BASE + route, { waitUntil: 'networkidle', timeout: 20000 });
  } catch {
    try { await page.goto(BASE + route, { waitUntil: 'load', timeout: 20000 }); } catch { ok = false; }
  }
  if (!ok) { page.off('console', onErr); page.off('pageerror', onErr); return { screen: name, blank: true, error: 'nav' }; }
  await page.evaluate(() => document.fonts?.ready).catch(() => {});
  if (THEME === 'dark') await page.evaluate(() => document.documentElement.setAttribute('data-theme', 'dark')).catch(() => {});
  await page.waitForTimeout(300);
  const buf = await page.screenshot();
  const img = sharp(buf);
  const { width, height } = await img.metadata();
  const { dominant } = await img.stats();
  const raw = await img.removeAlpha().raw().toBuffer();
  let diff = 0;
  const total = width * height;
  for (let i = 0; i < raw.length; i += 3) {
    const d = Math.abs(raw[i] - dominant.r) + Math.abs(raw[i + 1] - dominant.g) + Math.abs(raw[i + 2] - dominant.b);
    if (d > 24) diff += 1;
  }
  const nonBlankPct = (diff / total) * 100;

  const ctas = await page.$$eval(CTA_SEL, (els) =>
    els.slice(0, 8).map((el) => {
      const r = el.getBoundingClientRect();
      if (r.width < 8 || r.height < 8) return { hit: false, why: 'invisible' };
      const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
      const top = document.elementFromPoint(cx, cy);
      return { hit: !!top && (el === top || el.contains(top) || (top.contains?.(el) ?? false)), why: top ? top.tagName + '.' + (top.className?.toString?.().slice(0, 40) ?? '') : 'null' };
    }),
  );
  page.off('console', onErr);
  page.off('pageerror', onErr);
  return {
    screen: name,
    route,
    nonBlankPct: Number(nonBlankPct.toFixed(2)),
    blank: nonBlankPct < 3,
    ctas,
    ctaOk: ctas.length === 0 || ctas.some((c) => c.hit),
    consoleErrors: errors.slice(0, 5),
  };
}

await mkdir(OUT, { recursive: true });
const browser = await chromium.launch({ args: ['--no-sandbox', '--force-color-profile=srgb'] });
const ctx = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1, locale: 'ar' });
const page = await ctx.newPage();
await page.emulateMedia({ colorScheme: THEME }); /* emulateMedia lives on the Page, not the Context */
const rows = [];
for (const [name, route] of Object.entries(ROUTES)) {
  if (ONLY.length && !ONLY.includes(name)) continue;
  try { rows.push(await smoke(page, name, route)); }
  catch (e) { rows.push({ screen: name, error: String(e).slice(0, 120) }); }
}
await browser.close();
await writeFile(path.join(OUT, `smoke-${W}x${H}-${THEME}.json`), JSON.stringify(rows, null, 2));
const bad = rows.filter((r) => r.blank || r.error || !r.ctaOk || (r.consoleErrors?.length ?? 0) > 0);
console.log(JSON.stringify({ screens: rows.length, problems: bad.length, rows }, null, 2));
process.exitCode = bad.length ? 1 : 0;
