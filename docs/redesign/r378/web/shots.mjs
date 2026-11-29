#!/usr/bin/env node
/**
 * r378 WP1 — the evidence shot tool.
 *
 * Captures viewport screenshots of given routes at given widths and
 * scroll fractions, as compressed webp (each file well under the
 * 500KB size-gate ceiling; the whole docs push stays under 5MB).
 *
 *   node docs/redesign/r378/web/shots.mjs \
 *     --base=http://localhost:4173 \
 *     --out=docs/redesign/r378/web/evidence/wpi \
 *     --routes=/campus,/capabilities \
 *     --widths=360,1920 --scrolls=0,0.5
 *
 * Needs a running app (vite preview). Chromium bundled
 * (PW_CHROME_CHANNEL=bundled) — the sandbox has no system Chrome.
 */
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';

const flag = (name, fallback) => {
  const hit = process.argv.find((a) => a.startsWith(`--${name}=`));
  return hit ? hit.slice(name.length + 3) : fallback;
};
const base = flag('base', 'http://localhost:4173').replace(/\/$/, '');
const outDir = resolve(flag('out', 'docs/redesign/r378/web/evidence/tmp'));
const routes = flag('routes', '/').split(',').map((r) => r.trim()).filter(Boolean);
const widths = flag('widths', '360,1920').split(',').map(Number);
const scrolls = flag('scrolls', '0,0.5').split(',').map(Number);
const label = flag('label', 'after');

mkdirSync(outDir, { recursive: true });

const browser = await chromium.launch(
  process.env.PW_CHROME_CHANNEL === 'bundled' ? {} : { channel: 'chrome' },
);
const ctx = await browser.newContext({
  viewport: { width: 1000, height: 800 },
  locale: 'ar-LY',
  colorScheme: 'light',
  deviceScaleFactor: 1,
});
try { await ctx.addInitScript('try { sessionStorage.setItem("ulara-intro-skip", "1") } catch (e) {}'); } catch { /* storage blocked */ }
const page = await ctx.newPage();

const name = (route, w, s) =>
  `${label}-${route.replace(/\//g, '_').replace(/^_+|_+$/g, '') || 'root'}-${w}${s ? `-s${Math.round(s * 100)}` : ''}.webp`;

for (const route of routes) {
  for (const w of widths) {
    await page.setViewportSize({ width: w, height: w < 900 ? Math.round(w * 2.2) : 900 });
    await page.goto(`${base}${route}`, { waitUntil: 'networkidle', timeout: 45_000 });
    await page.waitForTimeout(900);
    for (const s of scrolls) {
      await page.evaluate(`(() => {
        const c = document.querySelector('.content');
        if (c) c.scrollTop = Math.round((c.scrollHeight - c.clientHeight) * ${s});
        else window.scrollTo({ top: Math.round((document.documentElement.scrollHeight - window.innerHeight) * ${s}), behavior: 'instant' });
      })()`);
      await page.waitForTimeout(500);
      const file = resolve(outDir, name(route, w, s));
      await page.screenshot({ path: file, type: 'webp', quality: 72, scale: 'css' });
      console.log(`${route} @${w} s=${s} → ${file.split('/').pop()}`);
    }
  }
}
await browser.close();
console.log('done.');
