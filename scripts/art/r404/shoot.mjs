#!/usr/bin/env node
/**
 * r404 shoot.mjs — before/after captures for the public-face round.
 * Usage:
 *   node scripts/art/r404/shoot.mjs --base http://localhost:5179 \
 *        --out /home/z/my-project/art/r404/before [--only home,auth] [--full] [--rm]
 * Screens: 1440x900 + 390x844, light + dark. Waits on load + fonts, never sleeps > 3s.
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
const has = (k) => process.argv.includes(`--${k}`);

const BASE = arg('base', 'http://localhost:5179');
const OUT = arg('out', '/home/z/my-project/art/r404/shots');
const ONLY = arg('only', '').split(',').filter(Boolean);
const FULL = has('full');
const RM = has('rm');
const SETTLE = has('settle'); /* wait for the entrance choreography to finish before capture */
const AT = arg('at', ''); /* scroll to this selector before capture (band-level deltas) */
const AT_OFFSET = parseInt(arg('at-offset', '0'), 10) || 0; /* extra px past the anchor */
const MID = has('mid'); /* tall pinned tracks: park at mid-travel (the relaxing state) */
const END = has('end'); /* tall pinned tracks: park at end-travel (the clean still state) */

/* name → route (public face of the product) */
const ROUTES = {
  home: '/', about: '/about', help: '/help', contact: '/contact',
  app: '/app', universities: '/universities', features: '/features',
  campus: '/campus', capabilities: '/capabilities', vision: '/vision',
  competitions: '/competitions', colleges: '/colleges',
  'legal-privacy': '/legal/privacy', 'legal-terms': '/legal/terms',
  'legal-accessibility': '/legal/accessibility',
  auth: '/auth', register: '/auth/register', forgot: '/auth/forgot-password',
  reset: '/auth/reset-password',
  'err-404': '/404', 'err-403': '/403', 'err-500': '/500',
  maintenance: '/maintenance', brand: '/__brand', plates: '/__plates',
};

const VIEWPORTS = [
  [1440, 900],
  [390, 844],
];
const THEMES = ['light', 'dark'];

async function shoot(page, name, route, w, h, theme) {
  await page.setViewportSize({ width: w, height: h });
  if (theme === 'dark') await page.emulateMedia({ colorScheme: 'dark' });
  else await page.emulateMedia({ colorScheme: 'light' });
  let ok = true;
  try {
    await page.goto(BASE + route, { waitUntil: 'networkidle', timeout: 20000 });
  } catch {
    try { await page.goto(BASE + route, { waitUntil: 'load', timeout: 20000 }); } catch { ok = false; }
  }
  if (!ok) return { name, route, error: 'navigation failed' };
  await page.evaluate(() => document.fonts?.ready).catch(() => {});
  if (theme === 'dark') {
    /* theme store resolves 'system' → media; force the token sheet to be sure */
    await page.evaluate(() => document.documentElement.setAttribute('data-theme', 'dark')).catch(() => {});
  }
  await page.waitForTimeout(theme === 'dark' ? 450 : 250); /* colour transitions settle */
  if (SETTLE) {
    /* entrance choreography: wait for the LAST staged animation (the drawn
       amber underline — it finishes after the word springs and the count-up);
       capped at 3 s, then a single frame of rest. */
    await page
      .waitForFunction(
        () => {
          const p = document.querySelector('.r4-underline-path');
          if (!p) return true;
          const off = parseFloat(getComputedStyle(p).strokeDashoffset);
          return Number.isNaN(off) || off < 1;
        },
        { timeout: 3000 },
      )
      .catch(() => {});
    await page.waitForTimeout(140);
  }
  if (AT) {
    /* band-level capture: bring the selector's band into the viewport.
       --mid parks at half the pin travel (the scrub's relaxing state);
       --end parks at full travel (the clean, finished still state —
       the same frame a reduced-motion visitor sees); otherwise the
       band top anchors near the top. */
    await page.evaluate(
      ({ sel, mid, end, off }) => {
        const el = document.querySelector(sel);
        if (!el) return;
        const top = el.getBoundingClientRect().top + window.scrollY;
        const travel = el.getBoundingClientRect().height - window.innerHeight;
        const y = end && travel > 60
          ? top + travel
          : mid && travel > 60
            ? top + travel / 2
            : Math.max(0, top - 90 + off);
        window.scrollTo(0, y);
      },
      { sel: AT, mid: MID, end: END, off: AT_OFFSET },
    );
    await page.waitForTimeout(380); /* sticky pin + one scrub frame settle */
  }
  const file = path.join(OUT, `${name}-${w}x${h}-${theme}.png`);
  await page.screenshot({ path: file, fullPage: FULL });
  return { name, route, file };
}

const manifest = [];
const browser = await chromium.launch({ args: ['--no-sandbox', '--force-color-profile=srgb'] });
const ctx = await browser.newContext({ deviceScaleFactor: 1, locale: 'ar' });
const page = await ctx.newPage();
await page.emulateMedia({ reducedMotion: RM ? 'reduce' : 'no-preference' });

await mkdir(OUT, { recursive: true });
for (const [name, route] of Object.entries(ROUTES)) {
  if (ONLY.length && !ONLY.includes(name)) continue;
  for (const [w, h] of VIEWPORTS) {
    for (const theme of THEMES) {
      const suffix = RM ? '-rm' : '';
      const key = `${name}${suffix}`;
      try {
        const r = await shoot(page, key, route, w, h, theme);
        manifest.push(r);
      } catch (e) {
        manifest.push({ name: key, route, error: String(e).slice(0, 120) });
      }
    }
  }
}
await browser.close();
await writeFile(path.join(OUT, 'manifest.json'), JSON.stringify(manifest, null, 2));
const bad = manifest.filter((m) => m.error);
console.log(JSON.stringify({ done: manifest.length - bad.length, failed: bad.length, errors: bad }, null, 2));
