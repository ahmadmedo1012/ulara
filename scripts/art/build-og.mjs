#!/usr/bin/env node
/** Render the 1200×630 web share card from the ULARA token palette and the official lockup. */
import { createRequire } from 'node:module';
import { mkdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../..', import.meta.url));
const { chromium } = createRequire(join(root, 'frontend/package.json'))('playwright');
const sharp = createRequire(join(root, 'package.json'))('sharp');
const publicDir = join(root, 'frontend/public');
const OUT_DIR = join(publicDir, 'og');
const BRAND_DIR = join(publicDir, 'brand');
const { color: { brand } } = JSON.parse(readFileSync(join(root, 'shared/design-tokens.json'), 'utf8'));
const lockup = readFileSync(join(BRAND_DIR, 'lockup.svg'), 'utf8');
const lightLockup = lockup.replaceAll('#121212', brand.white).replaceAll('#C82924', brand.primary);
const face = (file) => readFileSync(join(publicDir, 'fonts', file)).toString('base64');
const marks = [[142,493],[285,548],[416,393],[552,500],[231,367]]
  .map(([x,y]) => `<path d="M${x - 6} ${y}h12m-6 -6v12"/>`).join('');

const html = `<!doctype html><html lang="ar" dir="rtl"><meta charset="utf-8"><style>
  @font-face{font-family:Plex;src:url(data:font/woff2;base64,${face('ibm-plex-sans-arabic-arabic-600-normal.woff2')}) format('woff2');font-weight:600}
  @font-face{font-family:Geist;src:url(data:font/woff2;base64,${face('geist-mono-500-normal-latin.woff2')}) format('woff2');font-weight:500}
  *{box-sizing:border-box}html,body{margin:0;width:1200px;height:630px;overflow:hidden}
  body{position:relative;background:${brand.ink};color:${brand.white};font-family:Plex,sans-serif}
  .grid{position:absolute;inset:0;width:100%;height:100%}
  .layout{position:absolute;inset:56px 75px;display:flex;flex-direction:column;align-items:flex-start}
  .lockup{width:126px}.lockup svg{display:block;width:100%;height:auto}
  h1{font-size:88px;font-weight:600;line-height:1.04;margin:106px 0 30px}
  h1 span{display:block}h1 span:last-child{color:${brand.primary}}
  .foot{align-self:stretch;margin-top:auto;padding-top:15px;border-top:1px solid #45615e;display:flex;justify-content:space-between;align-items:center}
  .caption{font:500 15px Geist,monospace;letter-spacing:0.09em}.cross{color:${brand.primary};font:500 23px Geist,monospace}
</style>
<svg class="grid" viewBox="0 0 1200 630" aria-hidden="true">
  <defs><linearGradient id="plan"><stop stop-color="${brand.primary}" stop-opacity=".6"/><stop offset="1" stop-color="${brand.primary}" stop-opacity="0"/></linearGradient></defs>
  <g fill="none" stroke="url(#plan)" stroke-width="1.35">
    <path d="M-20 417 257 317 642 457 393 566 120 489 21 526 266 635"/>
    <path d="M-18 382 257 279 757 467M257 279v38m-68 25 377 145m-451-116 405 146M38 398l428 144M-14 425l409 141m-78-204-260 108m345-78-262 112m346-84-264 113m347-82-262 108"/>
    <path d="M140 363v-60l125-47 101 38v61m-226-52 102 40 124-49m-124 49v49m-57-72v39m102-114v38m77 98v-39l74-29 103 38v51m-177-60 102 38 75-29m-75 29v46"/>
  </g>
  <g fill="none" stroke="${brand.primary}" stroke-width="1.1" opacity=".55">${marks}</g>
</svg>
<main class="layout"><div class="lockup">${lightLockup}</div>
  <h1><span>نظام تشغيل</span><span>الجامعة</span></h1>
  <div class="foot"><span class="caption" dir="ltr">ULARA / UNIVERSITY OS</span><span class="cross" aria-hidden="true">+</span></div>
</main></html>`;

mkdirSync(OUT_DIR, { recursive: true });
const browser = await chromium.launch({
  headless: true,
  ...(process.env.ULARA_E2E_EXECUTABLE ? { executablePath: process.env.ULARA_E2E_EXECUTABLE } : {}),
});
try {
  const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 });
  await page.setContent(html, { waitUntil: 'load' });
  await page.evaluate(() => document.fonts.ready);
  const image = await page.screenshot();
  await Promise.all([
    sharp(image).png({ compressionLevel: 9 }).toFile(join(OUT_DIR, 'ulara-og-1200x630.png')),
    sharp(image).webp({ quality: 88 }).toFile(join(OUT_DIR, 'ulara-og-1200x630.webp')),
    sharp(image).jpeg({ quality: 88, chromaSubsampling: '4:4:4', mozjpeg: true }).toFile(join(BRAND_DIR, 'ulara-og.jpg')),
  ]);

  /* the mail lockup: the committed kit lockup on transparency */
  await page.setViewportSize({ width: 360, height: 175 });
  await page.setContent(
    `<!doctype html><meta charset="utf-8"><style>*{margin:0}body{width:360px;height:175px;overflow:hidden;display:flex;align-items:center;justify-content:center}svg{width:352px;height:auto;display:block}</style><body>${lockup}</body>`,
    { waitUntil: 'load' },
  );
  await page.screenshot({ path: join(BRAND_DIR, 'email-lockup.png'), omitBackground: true });

} finally {
  await browser.close();
}
console.log('build-og: generated 1200×630 web share card');
