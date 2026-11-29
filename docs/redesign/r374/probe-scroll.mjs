#!/usr/bin/env node
/**
 * r374 S2 probe — is the landing's scroll a native flow on this viewport?
 *
 * Reports, per band, the headline stage's computed position and the head's
 * block-size against the viewport: a head taller than ~1.2 screens with a
 * sticky stage is a PINNED runway, which on touch hijacks the native fling.
 * Also reports the total document height and whether a stepped scroll ever
 * leaves an empty viewport (a blank band).
 *
 *   node docs/redesign/r374/probe-scroll.mjs <url> [width]
 */
import { chromium } from 'playwright';

const [, , url = 'http://127.0.0.1:5310/', widthArg = '390'] = process.argv;
const width = Number(widthArg);
const browser = await chromium.launch(
  process.env.PW_CHROME_CHANNEL === 'bundled' ? {} : { channel: 'chrome' },
);
const ctx = await browser.newContext({
  viewport: { width, height: width >= 900 ? 900 : 844 },
  locale: 'ar-LY',
  isMobile: width < 900,
  hasTouch: width < 900,
});
const page = await ctx.newPage();
await page.addInitScript(() => sessionStorage.setItem('ulara-intro-skip', '1'));
await page.goto(url, { waitUntil: 'networkidle' });
await page.waitForTimeout(600);

const report = await page.evaluate(() => {
  const vh = window.innerHeight;
  const rows = [];
  for (const band of document.querySelectorAll('[data-stage], #handoff, #showcase, #principles, #roles')) {
    const head = band.querySelector('.w369-band-head, header');
    const stage = band.querySelector('.w369-band-stage');
    if (!head) continue;
    const cs = getComputedStyle(head);
    const scs = stage ? getComputedStyle(stage) : null;
    rows.push({
      id: band.id || band.className.split(' ')[0],
      headScreens: +(head.getBoundingClientRect().height / vh).toFixed(2),
      headMinBlock: cs.minBlockSize,
      stagePosition: scs?.position ?? '—',
    });
  }
  return { vh, doc: document.documentElement.scrollHeight, rows };
});

console.log(`\n== ${width}px · viewport ${report.vh} · document ${report.doc}px ==`);
for (const r of report.rows) {
  console.log(
    `${r.id.padEnd(22)} head=${String(r.headScreens).padStart(5)} screens  ` +
      `min-block=${r.headMinBlock.padEnd(8)} stage=${r.stagePosition}`,
  );
}

/* stepped scroll: does any step land on a viewport with no readable text? */
const blanks = [];
const docH = report.doc;
for (let y = 0; y < docH - report.vh; y += report.vh) {
  await page.evaluate((t) => window.scrollTo({ top: t, behavior: 'instant' }), y);
  await page.waitForTimeout(120);
  const textLen = await page.evaluate(() => {
    const vh = window.innerHeight;
    let n = 0;
    for (const el of document.querySelectorAll('h1,h2,h3,p,li,button')) {
      const r = el.getBoundingClientRect();
      if (r.top < vh - 40 && r.bottom > 40 && (el.textContent ?? '').trim().length > 2) n += 1;
    }
    return n;
  });
  if (textLen === 0) blanks.push(y);
}
console.log(blanks.length ? `BLANK VIEWPORTS at y=${blanks.join(', ')}` : 'no blank viewport in the stepped scroll');
await browser.close();
