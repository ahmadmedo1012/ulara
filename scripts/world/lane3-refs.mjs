/**
 * lane3-refs.mjs — measure the five lane-3 reference sites at 390px and
 * 1440px: computed CSS of buttons/cards/inputs, type scale, spacing
 * rhythm, motion values. Writes docs/world/lane3/REFERENCE-NOTES.md data
 * (JSON) — the notes file maps them to the contract tokens.
 * System study only: no assets are copied.
 */
import { chromium } from '@playwright/test';
import { writeFileSync, mkdirSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(HERE, '../..');
const OUT = resolve(ROOT, 'docs/world/lane3');
mkdirSync(OUT, { recursive: true });

const SITES = [
  { name: 'khan-academy', url: 'https://www.khanacademy.org', probe: ['a[href*="signup"]', 'button', '[class*="card"]'] },
  { name: 'coursera', url: 'https://www.coursera.org', probe: ['button', 'a[href]'] },
  { name: 'headspace', url: 'https://www.headspace.com', probe: ['button', 'a[href]'] },
  { name: 'zero', url: 'https://learnwithzero.com', probe: ['button', 'a[href]'] },
  { name: 'soas', url: 'https://www.soas.ac.uk', probe: ['button', 'a[href]'] },
];

const browser = await chromium.launch();
const report = {};

for (const site of SITES) {
  report[site.name] = {};
  for (const [w, h, label] of [[1440, 900, 'd'], [390, 844, 'm']]) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, locale: 'en-US' });
    const page = await ctx.newPage();
    try {
      await page.goto(site.url, { waitUntil: 'domcontentloaded', timeout: 45000 });
      await page.waitForTimeout(3500);
      // scroll a bit to trigger reveals
      await page.evaluate(() => window.scrollTo(0, Math.round(window.innerHeight * 0.8)));
      await page.waitForTimeout(1200);
      const data = await page.evaluate(() => {
        const pick = (sel) => Array.from(document.querySelectorAll(sel)).filter((el) => {
          const r = el.getBoundingClientRect();
          const s = getComputedStyle(el);
          return r.width > 40 && r.height > 16 && s.visibility !== 'hidden' && s.display !== 'none';
        }).slice(0, 6);
        const measure = (el) => {
          const s = getComputedStyle(el);
          const r = el.getBoundingClientRect();
          return {
            tag: el.tagName.toLowerCase(),
            text: (el.textContent || '').trim().slice(0, 24),
            w: Math.round(r.width), h: Math.round(r.height),
            radius: s.borderRadius, pad: s.padding,
            font: s.fontFamily.split(',')[0].slice(0, 32),
            fs: s.fontSize, fw: s.fontWeight, lh: s.lineHeight,
            bg: s.backgroundColor, fg: s.color,
            shadow: s.boxShadow === 'none' ? 'none' : s.boxShadow.slice(0, 120),
            transition: s.transitionDuration + ' ' + s.transitionTimingFunction.slice(0, 60),
          };
        };
        const buttons = pick('button, a[class*="btn"], a[class*="button"], [role="button"]');
        const cards = pick('[class*="card"], article');
        const headings = pick('h1, h2');
        const body = document.querySelector('p');
        return {
          buttons: buttons.map(measure),
          cards: cards.map(measure),
          headings: headings.map(measure),
          body: body ? measure(body) : null,
          scrollbarWidth: window.innerWidth - document.documentElement.clientWidth,
          hasSmoothScroll: getComputedStyle(document.documentElement).scrollBehavior,
        };
      });
      report[site.name][label] = data;
      console.log(`OK ${site.name} ${label}`);
    } catch (e) {
      report[site.name][label] = { error: String(e).split('\n')[0] };
      console.log(`ERR ${site.name} ${label}: ${String(e).split('\n')[0]}`);
    }
    await ctx.close();
  }
}

await browser.close();
writeFileSync(resolve(OUT, 'reference-measurements.json'), JSON.stringify(report, null, 2));
console.log('WROTE reference-measurements.json');
