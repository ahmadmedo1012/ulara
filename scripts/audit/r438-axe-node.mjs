#!/usr/bin/env node
/** r438-axe-node — dump the exact failing axe node on a surface. */
import { chromium } from 'playwright';
import { resolve } from 'node:path';
const REPO = resolve(import.meta.dirname ?? new URL('.', import.meta.url).pathname, '../..');
const { installMockApi } = await import(resolve(REPO, 'frontend/tests/e2e/fixtures/mock-transport.ts'));
const { STUDENT_USER } = await import(resolve(REPO, 'frontend/tests/e2e/fixtures/api-fixtures.ts'));
const url = process.argv[2] ?? '/student/ai';
const theme = process.argv[3] ?? 'light';
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, locale: 'ar-LY', colorScheme: theme, reducedMotion: 'no-preference' });
await installMockApi(ctx, { sessionUser: STUDENT_USER });
const page = await ctx.newPage();
await page.goto(`http://localhost:4173${url}`, { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(1500);
await page.addScriptTag({ path: resolve(REPO, 'node_modules/axe-core/axe.min.js') });
const out = await page.evaluate(async () => {
  const res = await (window).axe.run(document, { runOnly: ['wcag2a', 'wcag2aa'] });
  return res.violations.filter(v => v.impact === 'serious' || v.impact === 'critical').map(v => ({
    id: v.id, nodes: v.nodes.map(n => ({ html: n.html.slice(0, 160), target: n.target[0], msg: n.any[0]?.message }))
  }));
});
console.log(JSON.stringify(out, null, 1));
await browser.close();
