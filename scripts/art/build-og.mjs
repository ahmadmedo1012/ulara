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
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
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

const html = `<!doctype html><meta charset="utf-8">
<style>
  * { margin: 0; padding: 0; box-sizing: border-box; }
  html, body { width: 1200px; height: 630px; overflow: hidden; }
  body { background: #FBF6EC; color: #1E1A3C; font-family: 'Baloo Bhaijaan 2', 'Readex Pro', sans-serif; position: relative; }
  /* r389A · the graphic system, standalone: the wash/dots are the
     --grad-amber-wash + --pattern-dot constructions and the plate is
     the phone-stage arch (--shape-arch), painted in the kit palette. */
  .wash { position: absolute; inset: 0; background:
    radial-gradient(46% 44% at 84% 2%, rgba(242, 154, 31, 0.16), transparent 72%),
    radial-gradient(40% 42% at 4% 100%, rgba(236, 230, 250, 0.85), transparent 76%); }
  .dots { position: absolute; inset: 0; background-image: radial-gradient(rgba(30, 26, 60, 0.10) 1.5px, transparent 1.5px); background-size: 22px 22px;
    -webkit-mask-image: radial-gradient(76% 76% at 50% 42%, black, transparent 88%); mask-image: radial-gradient(76% 76% at 50% 42%, black, transparent 88%); }
  .arch { position: absolute; left: 50%; top: 56px; width: 680px; height: 300px; transform: translateX(-50%);
    border-radius: 300px 300px 32px 32px;
    background: linear-gradient(180deg, #ECE6FA, rgba(252, 229, 222, 0.55));
    box-shadow: inset 0 0 0 1px rgba(30, 26, 60, 0.07), 0 18px 44px -18px rgba(30, 26, 60, 0.18); }
  .lock { position: absolute; left: 50%; top: 90px; width: 560px; transform: translateX(-50%); }
  .lock svg { width: 100%; height: auto; display: block; }
  .desc { position: absolute; left: 0; right: 0; top: 400px; text-align: center; font-size: 40px; font-weight: 600; }
  .en { position: absolute; left: 0; right: 0; top: 470px; text-align: center; font-family: ui-monospace, monospace; font-size: 18px; letter-spacing: 6px; color: #5b5675; }
  .rule { position: absolute; left: 50%; top: 560px; width: 56px; height: 4px; margin-left: -28px; background: #F29A1F; border-radius: 2px; }
</style>
<div class="wash"></div>
<div class="dots"></div>
<div class="arch"></div>
<div class="lock">${lockup}</div>
<div class="desc" dir="rtl">نظام تشغيل الجامعة</div>
<div class="en">ULARA — UNIVERSITY OS</div>
<div class="rule"></div>
<script>document.fonts.ready.then(() => setTimeout(() => window.__done = true, 200));</script>
`;

mkdirSync(OUT_DIR, { recursive: true });
writeFileSync('/tmp/r359-og.html', html);

const browser = await chromium.launch({ headless: true });
const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 });
await page.goto('file:///tmp/r359-og.html', { waitUntil: 'networkidle' });
await page.evaluate(() => document.fonts.ready);
await page.waitForTimeout(300);
await page.screenshot({ path: join(OUT_DIR, 'ulara-og-1200x630.png') });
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
