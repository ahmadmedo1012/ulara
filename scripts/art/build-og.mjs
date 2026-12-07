#!/usr/bin/env node
/**
 * build-og.mjs — the r397 brand-channel raster generator (W4).
 *
 * Prints, from ONE canonical source (frontend/src/brand/mark.ts), the
 * whole install/social identity in the printmaking grammar of the
 * experience plates (STATE.md: paper/ink/crimson/gold/split fields,
 * crimson misregistration, crop marks, ghost-word marks):
 *
 *   og/ulara-og-1200x630.png        the Open-Graph/Twitter card
 *   og/ulara-og-1200x630.webp       its ≤60KB webp twin
 *   brand/ulara-og.jpg              the og:image twin served by index.html
 *   brand/icon-{180,192,512}.png    the kit icon (purpose "any") — ink
 *                                   ground, paper U with the crimson
 *                                   misregistration echo, gold crop
 *                                   marks on three corners (the fourth
 *                                   corner is the star's: the crimson
 *                                   star IS that print's registration
 *                                   mark), all full-bleed
 *   brand/icon-{192,512}-maskable.png  maskable twins — the mark scaled
 *                                   inside the 80% safe circle, no
 *                                   corner furniture (the mask would
 *                                   cut it)
 *   brand/email-lockup.png          the lockup on transparency for mail
 *
 * Colours — the five print families only: paper #F3F1E9, ink #121212,
 * crimson #C82924, gold #AE9C74 (decorative tier), split = paper/ink
 * composition. No other hue is baked into any raster.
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
const BRAND_DIR = join(ROOT, 'frontend', 'public', 'brand');
const FONT_DIR = join(ROOT, 'frontend', 'public', 'fonts');

/* ── the ONE mark — parsed from mark.ts, never restated ─────────────── */
const markSrc = readFileSync(join(ROOT, 'frontend', 'src', 'brand', 'mark.ts'), 'utf8');
function need(re, name) {
  const m = re.exec(markSrc);
  if (!m) { console.error(`build-og: cannot find ${name} in mark.ts`); process.exit(1); }
  return m[1];
}
const VESSEL = need(/MARK_VESSEL_PATH = '([^']+)'/, 'MARK_VESSEL_PATH');
const STAR_D = need(/MARK_STAR_PATH =\s*'([^']+)'/, 'MARK_STAR_PATH');
const STAR = /MARK_STAR = \{ x: ([\d.]+), y: ([\d.]+), rotate: (-?\d+), stroke: (\d+) \}/.exec(markSrc).slice(1).map(Number);
const VESSEL_W = Number(need(/MARK_VESSEL_STROKE = (\d+)/, 'MARK_VESSEL_STROKE'));

const PAPER = '#F3F1E9';
const INK = '#121212';
const CRIMSON = '#C82924';
const GOLD = '#AE9C74';

/* ── the icon plate: ink ground · crimson misregistration · crop marks ─ */
function iconSvg({ box = 1 }) {
  const o = +(((64 / box) - 64) / 2).toFixed(3); // centre the box in the canvas
  const vb = 64 / box;
  const ground = `<rect x="${-o}" y="${-o}" width="${vb}" height="${vb}" fill="${INK}"/>`;
  const marks = box === 1
    ? /* gold crop marks on three corners — the star holds the fourth */
      `<g stroke="${GOLD}" stroke-width="0.55" opacity="0.9" fill="none">
        <path d="M9.6 5H5.6V9.6"/><path d="M5.6 54.4V58.4H9.6"/><path d="M54.4 58.4H58.4V54.4"/>
      </g>`
    : '';
  const body = box === 1
    ? `<g transform="translate(1.3 1.3)"><path d="${VESSEL}" fill="none" stroke="${CRIMSON}" stroke-width="${VESSEL_W}" stroke-linecap="round" stroke-linejoin="round"/></g>
       <path d="${VESSEL}" fill="none" stroke="${PAPER}" stroke-width="${VESSEL_W}" stroke-linecap="round" stroke-linejoin="round"/>
       <path d="${STAR_D}" transform="translate(${STAR[0] + 1.1} ${STAR[1] + 1.1}) rotate(${STAR[2]})" fill="${GOLD}" stroke="${GOLD}" stroke-width="${STAR[3]}" stroke-linejoin="round" opacity="0.85"/>
       <path d="${STAR_D}" transform="translate(${STAR[0]} ${STAR[1]}) rotate(${STAR[2]})" fill="${CRIMSON}" stroke="${CRIMSON}" stroke-width="${STAR[3]}" stroke-linejoin="round"/>`
    : `<g transform="translate(32 32) scale(0.62) translate(-36 -30)">
         <g transform="translate(2 2)"><path d="${VESSEL}" fill="none" stroke="${CRIMSON}" stroke-width="${VESSEL_W}" stroke-linecap="round" stroke-linejoin="round"/></g>
         <path d="${VESSEL}" fill="none" stroke="${PAPER}" stroke-width="${VESSEL_W}" stroke-linecap="round" stroke-linejoin="round"/>
         <path d="${STAR_D}" transform="translate(${STAR[0] + 1.1} ${STAR[1] + 1.1}) rotate(${STAR[2]})" fill="${GOLD}" stroke="${GOLD}" stroke-width="${STAR[3]}" stroke-linejoin="round" opacity="0.85"/>
         <path d="${STAR_D}" transform="translate(${STAR[0]} ${STAR[1]}) rotate(${STAR[2]})" fill="${CRIMSON}" stroke="${CRIMSON}" stroke-width="${STAR[3]}" stroke-linejoin="round"/>
       </g>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${-o} ${-o} ${vb} ${vb}">${ground}${marks}${body}</svg>`;
}

/* ── self-hosted faces, inlined (data URLs) so the print is exact ────── */
const font = (file, family, weight) => {
  const b64 = readFileSync(join(FONT_DIR, file)).toString('base64');
  return `@font-face{font-family:'${family}';font-weight:${weight};font-style:normal;src:url(data:font/woff2;base64,${b64}) format('woff2');}`;
};
const FACES = [
  font('jomhuria-arabic-400-normal.woff2', 'Jomhuria', 400),
  font('reem-kufi-arabic-600-normal.woff2', 'Reem Kufi', 600),
  font('ibm-plex-sans-arabic-arabic-600-normal.woff2', 'IBM Plex Sans Arabic', 600),
  font('geist-mono-500-normal-latin.woff2', 'Geist Mono', 500),
].join('\n');

const lockup = readFileSync(join(BRAND_DIR, 'lockup.svg'), 'utf8');
/* the crimson misregistration echo: the SAME lockup, the whole sheet
   re-inked in crimson, offset behind the ink print (fill="none" seats
   are re-written to none too, so the vessel never fills solid) */
const echo = lockup
  .replaceAll('fill="#121212"', 'fill="#C82924"')
  .replaceAll('stroke="#121212"', 'stroke="#C82924"')
  .replaceAll('fill="none"', 'fill="none" data-keep');

/* ── the OG sheet: 1200×630 print ────────────────────────────────────── */
const html = `<!doctype html><meta charset="utf-8">
<style>
  ${FACES}
  * { margin: 0; padding: 0; box-sizing: border-box; }
  html, body { width: 1200px; height: 630px; overflow: hidden; }
  /* r397 · القرمزي والحبر والورق — the five print families only */
  body { background: ${PAPER}; color: ${INK}; position: relative; }
  .wash { position: absolute; inset: 0; background:
    radial-gradient(52% 48% at 50% 38%, rgba(255, 255, 255, 0.55), transparent 72%),
    radial-gradient(44% 40% at 86% 2%, rgba(174, 156, 116, 0.16), transparent 76%),
    radial-gradient(40% 42% at 4% 100%, rgba(18, 18, 18, 0.05), transparent 76%); }
  .dots { position: absolute; inset: 0; background-image: radial-gradient(rgba(18, 18, 18, 0.09) 1.5px, transparent 1.5px); background-size: 22px 22px;
    -webkit-mask-image: radial-gradient(76% 76% at 50% 42%, black, transparent 88%); mask-image: radial-gradient(76% 76% at 50% 42%, black, transparent 88%); }
  /* the ghost word: a cropped monumental impression, as on the plates */
  .ghost { position: absolute; inset-block-end: -118px; inset-inline-start: -46px;
    font-family: 'Jomhuria', sans-serif; font-size: 420px; line-height: 1; letter-spacing: 0;
    color: ${INK}; opacity: 0.065; direction: rtl; white-space: nowrap; user-select: none; }
  /* press furniture: crop marks on all four corners + registration rings */
  .crop, .crop i { position: absolute; background: ${INK}; }
  .crop { opacity: 0.8; }
  .crop.h { width: 26px; height: 1.5px; } .crop.v { width: 1.5px; height: 26px; }
  .reg { position: absolute; width: 14px; height: 14px; opacity: 0.8; }
  /* the engraved plate — square hairline grammar (radius 0) */
  .arch { position: absolute; left: 50%; top: 56px; width: 680px; height: 300px; transform: translateX(-50%);
    border-radius: 0;
    background: linear-gradient(180deg, rgba(255, 255, 255, 0.42), rgba(174, 156, 116, 0.10));
    box-shadow: inset 0 0 0 1.5px rgba(174, 156, 116, 0.55), inset 0 0 0 4px rgba(243, 241, 233, 0.9), inset 0 0 0 5px rgba(18, 18, 18, 0.14), 0 18px 44px -18px rgba(18, 18, 18, 0.16); }
  .rosette { position: absolute; left: 50%; top: 82px; width: 196px; height: 196px; transform: translateX(-50%);
    opacity: 0.46; }
  .rosette path, .rosette circle { fill: none; stroke: ${GOLD}; stroke-width: 1.25; }
  .lock { position: absolute; left: 50%; top: 90px; width: 560px; transform: translateX(-50%); }
  .lock .print, .lock .echo { position: relative; width: 100%; }
  .lock .echo { position: absolute; inset: 0; transform: translate(3px, 3px); opacity: 0.5; }
  .lock svg { width: 100%; height: auto; display: block; }
  .desc { position: absolute; left: 0; right: 0; top: 400px; text-align: center;
    font-family: 'Reem Kufi', 'IBM Plex Sans Arabic', sans-serif; font-weight: 600;
    font-size: 40px; letter-spacing: 0; color: ${INK}; }
  .en { position: absolute; left: 0; right: 0; top: 470px; text-align: center;
    font-family: 'Geist Mono', ui-monospace, monospace; font-weight: 500; font-size: 18px;
    letter-spacing: 6px; color: ${CRIMSON}; }
  .rule { position: absolute; left: 50%; top: 560px; width: 56px; height: 4px; margin-left: -28px;
    background: ${CRIMSON}; border-radius: 0; }
  .rule::after { content: ''; position: absolute; inset-inline-start: 3px; top: 6px; width: 56px; height: 1px; background: ${GOLD}; opacity: 0.9; }
</style>
<div class="wash"></div>
<div class="dots"></div>
<div class="ghost" aria-hidden="true">أُلارا</div>
<!-- crop marks: two hairlines per corner, pulled back from the trim -->
<div class="crop h" style="left:20px; top:34px;"></div><div class="crop v" style="left:34px; top:20px;"></div>
<div class="crop h" style="right:20px; top:34px;"></div><div class="crop v" style="right:34px; top:20px;"></div>
<div class="crop h" style="left:20px; bottom:34px;"></div><div class="crop v" style="left:34px; bottom:20px;"></div>
<div class="crop h" style="right:20px; bottom:34px;"></div><div class="crop v" style="right:34px; bottom:20px;"></div>
<!-- registration rings -->
<svg class="reg" style="right:66px; top:66px;" viewBox="0 0 14 14"><circle cx="7" cy="7" r="5.4" fill="none" stroke="${INK}" stroke-width="1.2"/><path d="M7 0V14M0 7H14" stroke="${INK}" stroke-width="1.2"/></svg>
<svg class="reg" style="left:66px; bottom:66px;" viewBox="0 0 14 14"><circle cx="7" cy="7" r="5.4" fill="none" stroke="${INK}" stroke-width="1.2"/><path d="M7 0V14M0 7H14" stroke="${INK}" stroke-width="1.2"/></svg>
<div class="arch"></div>
<svg class="rosette" viewBox="0 0 200 200" aria-hidden="true">
  <path d="M100 8 122 78 192 100 122 122 100 192 78 122 8 100 78 78Z"/>
  <path d="M100 24 116 84 176 100 116 116 100 176 84 116 24 100 84 84Z"/>
  <circle cx="100" cy="100" r="52"/>
  <circle cx="100" cy="100" r="30"/>
</svg>
<div class="lock"><div class="echo" aria-hidden="true">${echo}</div><div class="print">${lockup}</div></div>
<div class="desc" dir="rtl">نظام تشغيل الجامعة</div>
<div class="en">ULARA — UNIVERSITY OS</div>
<div class="rule"></div>
<script>document.fonts.ready.then(() => setTimeout(() => window.__done = true, 200));</script>
`;

mkdirSync(OUT_DIR, { recursive: true });
mkdirSync(BRAND_DIR, { recursive: true });

const browser = await chromium.launch({ headless: true });
const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 });
await page.setContent(html, { waitUntil: 'networkidle' });
await page.evaluate(() => document.fonts.ready);
const fontsOk = await page.evaluate(
  () => ['Jomhuria', 'Reem Kufi', 'IBM Plex Sans Arabic', 'Geist Mono']
    .map((f) => f + ':' + document.fonts.check("20px '" + f + "'"))
    .join(' '),
);
console.log('build-og: fonts loaded →', fontsOk);
await page.waitForTimeout(300);
await page.screenshot({ path: join(OUT_DIR, 'ulara-og-1200x630.png') });

/* the kit icon plates + the maskable twins */
for (const size of [180, 192, 512]) {
  await page.setViewportSize({ width: size, height: size });
  await page.setContent(
    `<!doctype html><meta charset="utf-8"><style>*{margin:0}body{width:${size}px;height:${size}px;overflow:hidden}svg{width:100%;height:100%;display:block}</style><body>${iconSvg({ box: 1 })}</body>`,
    { waitUntil: 'load' },
  );
  await page.screenshot({ path: join(BRAND_DIR, `icon-${size}.png`) });
}
for (const size of [192, 512]) {
  await page.setViewportSize({ width: size, height: size });
  await page.setContent(
    `<!doctype html><meta charset="utf-8"><style>*{margin:0}body{width:${size}px;height:${size}px;overflow:hidden}svg{width:100%;height:100%;display:block}</style><body>${iconSvg({ box: 0.62 })}</body>`,
    { waitUntil: 'load' },
  );
  await page.screenshot({ path: join(BRAND_DIR, `icon-${size}-maskable.png`) });
}

/* the mail lockup: the committed kit lockup on transparency */
await page.setViewportSize({ width: 360, height: 175 });
await page.setContent(
  `<!doctype html><meta charset="utf-8"><style>*{margin:0}body{width:360px;height:175px;overflow:hidden;display:flex;align-items:center;justify-content:center}svg{width:352px;height:auto;display:block}</style><body>${lockup}</body>`,
  { waitUntil: 'load' },
);
await page.screenshot({ path: join(BRAND_DIR, 'email-lockup.png'), omitBackground: true });

await browser.close();

// webp twin (≤ 60KB walk-down) + the og:image jpg twin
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

console.log('build-og: og/ulara-og-1200x630.{png,webp} · brand/{ulara-og.jpg, icon-*.png, email-lockup.png}');
