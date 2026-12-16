#!/usr/bin/env node
/**
 * r438-axe-repro — reproduce the axe color-contrast red on the settled
 * question: is the flagged pair a REAL palette miss or a mount-reveal
 * mid-fade? Dumps, per failing node: computed fg/bg, effective opacity
 * chain, running animations and their playState at axe time.
 *
 * Usage: node scripts/audit/r438-axe-repro.mjs --url /owner/content --w 768 --h 1024
 *   [--theme light] [--role OWNER] [--json out] [--base URL]
 */
import { chromium } from 'playwright';
import { writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const REPO = resolve(import.meta.dirname ?? new URL('.', import.meta.url).pathname, '../..');
const { installMockApi, seedSession } = await import(resolve(REPO, 'frontend/tests/e2e/fixtures/mock-transport.ts'));
const { OWNER_USER } = await import(resolve(REPO, 'frontend/tests/e2e/fixtures/api-fixtures.ts'));

const arg = (n, f) => { const i = process.argv.indexOf(`--${n}`); return i === -1 ? f : process.argv[i + 1] ?? f; };
const BASE = arg('base', 'http://127.0.0.1:4173').replace(/\/+$/, '');
const URL_PATH = arg('url', '/owner/content');
const W = Number(arg('w', 768)), H = Number(arg('h', 1024));
const THEME = arg('theme', 'light');
const ROLE = arg('role', 'OWNER');
const JSON_OUT = arg('json', '');

const browser = await chromium.launch();
const context = await browser.newContext({
  viewport: { width: W, height: H }, locale: 'ar-LY',
  colorScheme: THEME === 'dark' ? 'dark' : 'light',
  reducedMotion: 'no-preference',
});
const sessionUser = ROLE === 'guest' ? null : OWNER_USER;
await installMockApi(context, { sessionUser });
await seedSession(context, sessionUser, { theme: THEME });

const page = await context.newPage();
const throttle = Number(arg('cpu', 0));
if (throttle > 0) {
  const cdp = await context.newCDPSession(page);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: throttle });
}
await page.goto(`${BASE}${URL_PATH}`, { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(1200);

await page.addScriptTag({ path: resolve(REPO, 'node_modules/axe-core/axe.min.js') });
const report = await page.evaluate(async () => {
  const axe = (window).axe;
  const results = await axe.run(document, { runOnly: ['wcag2a', 'wcag2aa'] });
  const anims = [...document.getAnimations()].map((a) => {
    const t = a.effect?.getComputedTiming();
    return { state: a.playState, iter: t?.iterations, dur: t?.duration, delay: t?.delay,
      prop: a.transitionProperty ?? a.animationName ?? a.effect?.target?.tagName };
  });
  const nodeInfo = (el) => {
    const cs = getComputedStyle(el);
    const opChain = [];
    let cur = el;
    while (cur && cur !== document.body) {
      const o = parseFloat(getComputedStyle(cur).opacity);
      if (o < 1) opChain.push(`${cur.tagName.toLowerCase()}.${String(cur.className).split(' ').slice(0, 2).join('.')}=${o}`);
      cur = cur.parentElement;
    }
    const own = [...el.getAnimations()];
    return { opacity: cs.opacity, opChain, color: cs.color, bg: cs.backgroundColor,
      ownAnims: own.map((a) => ({ state: a.playState, dur: a.effect?.getComputedTiming().duration, delay: a.effect?.getComputedTiming().delay, fill: a.effect?.fill })) };
  };
  const failing = [];
  for (const v of results.violations.filter((x) => x.impact === 'serious' || x.impact === 'critical')) {
    for (const n of v.nodes) {
      const el = document.querySelector(n.target[0]);
      failing.push({ target: n.target[0], html: n.html.slice(0, 120),
        data: { fg: n.any[0]?.data.fgColor, bg: n.any[0]?.data.bgColor, ratio: n.any[0]?.data.contrastRatio },
        live: el ? nodeInfo(el) : null });
    }
  }
  return { violations: results.violations.filter((x) => x.impact === 'serious' || x.impact === 'critical').map((v) => v.id),
    failing, anims: anims.slice(0, 60), animCount: anims.length,
    unfinished: anims.filter((a) => a.state !== 'finished' && a.state !== 'idle').length };
});

console.log(JSON.stringify({ ...report, anims: report.anims.slice(0, 30) }, null, 1));
if (JSON_OUT) writeFileSync(JSON_OUT, JSON.stringify(report, null, 1));
await browser.close();
