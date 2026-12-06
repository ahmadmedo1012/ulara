#!/usr/bin/env node
/**
 * build-og.mjs — r359 A2: the 1200×630 Open-Graph image, the official
 * kit lockup + descriptor on the cream ground.
 *
 * Renders via chromium (the shared playwright seat) at exact pixels.
 * Output: frontend/public/og/ulara-og-1200x630.png (+ .webp).
 *
 * Run from the repo root:  node scripts/art/build-og.mjs
 */
import { createRequire } from 'node:module';
import { mkdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dirname, '..', '..');
const { chromium } = createRequire(join(ROOT, 'frontend', 'package.json'))('playwright');
const OUT_DIR = join(ROOT, 'frontend', 'public', 'og');

// The social card is the official kit lockup on the cream ground, with the
// product descriptor. The lockup rides the committed brand twin
// (frontend/public/brand/lockup.svg), never a hand-copied path.
const lockup = readFileSync(join(ROOT, 'frontend', 'public', 'brand', 'lockup.svg'), 'utf8');
const mark = readFileSync(join(ROOT, 'frontend', 'public', 'favicon.svg'), 'utf8');

const html = `<!doctype html><meta charset="utf-8">
<style>
  * { margin: 0; padding: 0; box-sizing: border-box; }
  html, body { width: 1200px; height: 630px; overflow: hidden; }
  /* r397 · القرمزي والحبر والورق — paper #F3F1E9 · ink #121212 ·
     crimson #C82924 · gold #AE9C74 hairlines (the canon; the retired
     Ink & Lapis palette (blue #1E3FD0 / amber #C9A24B) is gone). */
  body { background: #F3F1E9; color: #121212; font-family: 'Reem Kufi', 'IBM Plex Sans Arabic', sans-serif; position: relative; }
  .wash { position: absolute; inset: 0; background:
    radial-gradient(52% 48% at 50% 38%, rgba(255, 255, 255, 0.55), transparent 72%),
    radial-gradient(44% 40% at 86% 2%, rgba(174, 156, 116, 0.16), transparent 76%),
    radial-gradient(40% 42% at 4% 100%, rgba(18, 18, 18, 0.05), transparent 76%); }
  .dots { position: absolute; inset: 0; background-image: radial-gradient(rgba(18, 18, 18, 0.09) 1.5px, transparent 1.5px); background-size: 22px 22px;
    -webkit-mask-image: radial-gradient(76% 76% at 50% 42%, black, transparent 88%); mask-image: radial-gradient(76% 76% at 50% 42%, black, transparent 88%); }
  /* the engraved sheet — square hairline grammar (radius 0), gold keyline */
  .arch { position: absolute; left: 50%; top: 56px; width: 680px; height: 300px; transform: translateX(-50%);
    border-radius: 0;
    background: linear-gradient(180deg, rgba(255, 255, 255, 0.42), rgba(174, 156, 116, 0.10));
    box-shadow: inset 0 0 0 1.5px rgba(174, 156, 116, 0.55), inset 0 0 0 4px rgba(243, 241, 233, 0.9), inset 0 0 0 5px rgba(18, 18, 18, 0.14), 0 18px 44px -18px rgba(18, 18, 18, 0.16); }
  .rosette { position: absolute; left: 50%; top: 82px; width: 196px; height: 196px; transform: translateX(-50%);
    opacity: 0.46; }
  .rosette path { fill: none; stroke: #AE9C74; stroke-width: 1.25; }
  .lock { position: absolute; left: 50%; top: 90px; width: 560px; transform: translateX(-50%); }
  .lock svg { width: 100%; height: auto; display: block; }
  .desc { position: absolute; left: 0; right: 0; top: 400px; text-align: center; font-size: 40px; font-weight: 600; color: #121212; }
  .en { position: absolute; left: 0; right: 0; top: 470px; text-align: center; font-family: 'Geist Mono', ui-monospace, monospace; font-size: 18px; letter-spacing: 6px; color: #C82924; }
  .rule { position: absolute; left: 50%; top: 560px; width: 56px; height: 4px; margin-left: -28px; background: #C82924; border-radius: 0; }
</style>
<div class="wash"></div>
<div class="dots"></div>
<div class="arch"></div>
<svg class="rosette" viewBox="0 0 200 200" aria-hidden="true">
  <path d="M100 8 122 78 192 100 122 122 100 192 78 122 8 100 78 78Z"/>
  <path d="M100 24 116 84 176 100 116 116 100 176 84 116 24 100 84 84Z"/>
  <circle cx="100" cy="100" r="52"/>
  <circle cx="100" cy="100" r="30"/>
</svg>
<div class="lock">${lockup}</div>
<div class="desc" dir="rtl">نظام تشغيل الجامعة</div>
<div class="en">ULARA — UNIVERSITY OS</div>
<div class="rule"></div>
<script>document.fonts.ready.then(() => setTimeout(() => window.__done = true, 200));</script>
`;

mkdirSync(OUT_DIR, { recursive: true });
mkdirSync(join(ROOT, 'frontend', 'public', 'brand'), { recursive: true });

const browser = await chromium.launch({ headless: true });
const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 });
await page.setContent(html, { waitUntil: 'networkidle' });
await page.evaluate(() => document.fonts.ready);
await page.waitForTimeout(300);
await page.screenshot({ path: join(OUT_DIR, 'ulara-og-1200x630.png') });

const iconHtml = `<!doctype html><meta charset="utf-8"><style>*{margin:0}body{width:var(--size);height:var(--size);overflow:hidden;background:#121212}svg{width:100%;height:100%;display:block}</style><body style="--size:512px">${mark}</body>`;
for (const size of [180, 192, 512]) {
  await page.setViewportSize({ width: size, height: size });
  await page.setContent(iconHtml.replace('512px', `${size}px`), { waitUntil: 'networkidle' });
  await page.screenshot({ path: join(ROOT, 'frontend', 'public', 'brand', `icon-${size}.png`) });
}
await browser.close();

// webp twin (≤ 60KB walk-down)
execFileSync('python3', ['-c', `
from PIL import Image
src, dst = '${join(OUT_DIR, 'ulara-og-1200x630.png')}', '${join(OUT_DIR, 'ulara-og-1200x630.webp')}'
im = Image.open(src).convert('RGB')
q = 90
while q >= 40:
    im.save(dst, 'WEBP', quality=q, method=6)
    import os
    if os.path.getsize(dst) < 60000: break
    q -= 10
print('webp at q', q)
im.save('${join(ROOT, 'frontend', 'public', 'brand', 'ulara-og.jpg')}', 'JPEG', quality=88)
`], { stdio: ['ignore', 'inherit', 'inherit'] });

console.log('build-og: frontend/public/og/ulara-og-1200x630.{png,webp}');
