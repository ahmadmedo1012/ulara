#!/usr/bin/env node
/**
 * r405 shoot-public — capture the PUBLIC landing (`/`) for agent 1's
 * lane. Guest boot (no session), intro-skipped, frozen clock, mocked
 * transport, fonts + count-ups settled before every shot.
 *
 *   npx tsx scripts/art/r405/shoot-public.mjs \
 *     --out ~/ulara-evidence/r405/landing/before \
 *     [--sections hero,faq] [--viewports 1440,390] [--themes light,dark] \
 *     [--no-full] [--atlas] [--base-url http://localhost:5173]
 *
 * Output per band: <out>/<id>.<vp>.<theme>.png (viewport shot at the
 * band's top edge) + <out>/full.<vp>.<theme>.png (the stitched page).
 * full.png is stitched from viewport slices AFTER a bottom→top wake so
 * content-visibility bands are all rendered (the r404 lesson).
 */
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';

import { launch, bootGuest, listenErrors, settle, wake } from './public-lib.mjs';
import { SECTIONS, VIEWPORTS, ATLAS_VIEWPORTS } from './public-screens.mjs';

function arg(name, fallback = undefined) {
  const i = process.argv.indexOf(`--${name}`);
  if (i === -1) return fallback;
  const v = process.argv[i + 1];
  return v && !v.startsWith('--') ? v : true;
}
const list = (v) => (typeof v === 'string' ? v.split(',').map((s) => s.trim()) : undefined);

const out = path.resolve(arg('out', 'ulara-evidence/r405/landing/before').replace('~', process.env.HOME ?? '~'));
const secFilter = list(arg('sections'));
const vpNames = list(arg('viewports'));
const themes = list(arg('themes')) ?? ['light'];
const wantFull = arg('no-full') !== true;
const atlas = arg('atlas') === true;
const baseURL = arg('base-url', 'http://localhost:5173');

const allVp = atlas ? [...VIEWPORTS, ...ATLAS_VIEWPORTS] : [...VIEWPORTS];
const viewports = vpNames ? allVp.filter((v) => vpNames.includes(v.name)) : allVp;
const sections = secFilter ? SECTIONS.filter((s) => secFilter.includes(s.id)) : [...SECTIONS];

const manifest = [];
const browser = await launch();
try {
  for (const vp of viewports) {
    for (const theme of themes) {
      const { context, page } = await bootGuest(browser, {
        baseURL, theme, viewport: { width: vp.width, height: vp.height },
      });
      const errors = listenErrors(page);
      try {
        await page.goto('/', { waitUntil: 'load', timeout: 30000 });
        await settle(page);
        await mkdir(out, { recursive: true });

        /* ── the stitched full page (after the wake) ── */
        if (wantFull) {
          const dims = await wake(page);
          let wrote = false;
          if (dims && dims.sh > dims.ch + 40) {
            const n = Math.min(Math.ceil(dims.sh / dims.ch), 14);
            const parts = [];
            for (let i = 0; i < n; i++) {
              await page.evaluate((y) => {
                const el = document.scrollingElement ?? document.documentElement;
                el.scrollTop = y;
              }, i * dims.ch);
              await page.waitForTimeout(220);
              parts.push(await page.screenshot({ animations: 'disabled', timeout: 15000 }));
            }
            await page.evaluate(() => {
              const el = document.scrollingElement ?? document.documentElement;
              el.scrollTop = 0;
            });
            const b64 = await page.evaluate(async (b64s) => {
              const load = (src) => new Promise((resolve, reject) => {
                const img = new Image();
                img.onload = () => resolve(img);
                img.onerror = () => reject(new Error('decode'));
                img.src = `data:image/png;base64,${src}`;
              });
              const imgs = await Promise.all(b64s.map(load));
              const w = imgs[0].naturalWidth;
              const c = document.createElement('canvas');
              c.width = w;
              c.height = imgs[0].naturalHeight * imgs.length;
              const x = c.getContext('2d');
              imgs.forEach((img, i) => x.drawImage(img, 0, i * img.naturalHeight));
              return c.toDataURL('image/png').split(',')[1];
            }, parts.map((b) => b.toString('base64')));
            await writeFile(path.join(out, `full.${vp.name}.${theme}.png`), Buffer.from(b64, 'base64'));
            wrote = true;
          }
          if (!wrote) {
            await page.screenshot({
              path: path.join(out, `full.${vp.name}.${theme}.png`),
              fullPage: true, animations: 'disabled', timeout: 15000,
            });
          }
          await page.waitForTimeout(200);
        }

        /* ── the per-band viewport plates (band top at viewport top) ── */
        for (const s of sections) {
          await page.evaluate((step) => {
            /* on phones a scrub band's story lives at its STAGE — center
               it; everywhere else the band's top edge leads */
            const anchorSel = step.selM && window.innerWidth < 720 ? step.selM : step.sel;
            const el = document.querySelector(anchorSel);
            if (el) el.scrollIntoView({ block: anchorSel === step.selM ? 'center' : 'start' });
            /* a scrub band (step.scroll) is captured at that fraction of
               its pin travel — the moment its story lives in */
            if (typeof step.scroll === 'number' && el) {
              const track = el.querySelector('.w2-story-track') ?? el;
              const travel = track.getBoundingClientRect().height - window.innerHeight;
              if (travel > 60) window.scrollBy(0, travel * step.scroll);
            }
          }, { sel: s.sel, selM: s.selM, scroll: s.scroll });
          /* 850ms: the reveal springs are ~500-700ms; a 650ms settle caught
             mid-flight frames and made the delta gate noisy */
          await page.waitForTimeout(850);
          await page.screenshot({
            path: path.join(out, `${s.id}.${vp.name}.${theme}.png`),
            animations: 'disabled', timeout: 15000,
          });
          manifest.push({ band: s.id, viewport: vp.name, theme, consoleErrors: errors.slice(0) });
          console.log(`✓ ${s.id} ${vp.name} ${theme}`);
        }
        const overflow = await page.evaluate(
          () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
        );
        if (overflow > 0) console.log(`⚠ overflow ${overflow}px @ ${vp.name}`);
      } catch (e) {
        manifest.push({ error: String(e).slice(0, 300), viewport: vp.name, theme });
        console.log(`✗ ${vp.name} ${theme} — ${String(e).slice(0, 160)}`);
      }
      await context.close();
    }
  }
} finally {
  await browser.close();
}
await mkdir(out, { recursive: true });
await writeFile(
  path.join(out, 'manifest.json'),
  JSON.stringify({ generatedAt: new Date().toISOString(), baseURL, screens: manifest }, null, 2),
);
console.log(`\nshoot-public done → ${out}`);
