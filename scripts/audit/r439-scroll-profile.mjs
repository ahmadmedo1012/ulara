#!/usr/bin/env node
/** one-off: profile the landing scroll — attribute the long tasks */
import { chromium } from 'playwright';
import { resolve } from 'node:path';
const REPO = resolve(import.meta.dirname ?? new URL('.', import.meta.url).pathname, '../..');
const { installMockApi } = await import(resolve(REPO, 'frontend/tests/e2e/fixtures/mock-transport.ts'));
const BASE = 'http://localhost:5199';

const browser = await chromium.launch();
const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, locale: 'ar-LY', reducedMotion: 'no-preference' });
await installMockApi(context, { sessionUser: null });
const page = await context.newPage();
const cdp = await context.newCDPSession(page);
await page.goto(`${BASE}/`, { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(3500);

await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
await cdp.send('Profiler.enable');
await cdp.send('Profiler.setSamplingInterval', { interval: 500 });
await cdp.send('Profiler.start');

await page.mouse.move(720, 450);
for (let i = 0; i < 14; i++) { await page.mouse.wheel(0, 600); await page.waitForTimeout(90); }
await page.waitForTimeout(900);

const { profile } = await cdp.send('Profiler.stop');
await cdp.send('Profiler.disable');
await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });

/* aggregate self time by function */
const nodes = new Map(profile.nodes.map((n) => [n.id, n]));
const self = new Map();
const walk = (id, accum) => {
  accum = accum + 1;
  const node = nodes.get(id);
  const key = node ? `${node.callFrame.functionName || '(anon)'} @ ${(node.callFrame.url || '').split('/').slice(-1)[0]}:${node.callFrame.lineNumber}` : id;
  self.set(key, (self.get(key) ?? 0) + accum);
  for (const c of node?.children ?? []) walk(c, accum);
};
walk(profile.nodes[0].id, 0);
const top = [...self.entries()].sort((a, b) => b[1] - a[1]).slice(0, 40);
console.log('samples total:', [...self.values()].reduce((a, b) => a + b, 0));
for (const [k, v] of top) console.log(String(v).padStart(6), k);
await browser.close();
