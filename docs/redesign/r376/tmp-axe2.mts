import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { chromium } from 'playwright';
import { installMockApi, seedSession } from '../../../frontend/tests/e2e/fixtures/mock-transport.ts';
const INIT_SRC = readFileSync(resolve(import.meta.dirname, 'init-page.js'), 'utf8');
const AXE_SRC = readFileSync(resolve(import.meta.dirname, '../../../node_modules/axe-core/axe.min.js'), 'utf8');
const browser = await chromium.launch();
for (const [width, theme] of [[320, 'light'], [1024, 'light'], [1440, 'light'], [320, 'dark'], [1024, 'dark']] as const) {
  const ctx = await browser.newContext({ viewport: { width, height: 900 }, locale: 'ar-LY', colorScheme: theme });
  await installMockApi(ctx, { sessionUser: null as never, selectedInstitution: false });
  await seedSession(ctx, null as never, { theme, selectedInstitution: false });
  await ctx.addInitScript({ content: INIT_SRC });
  const page = await ctx.newPage();
  await page.goto('http://127.0.0.1:5173/', { waitUntil: 'networkidle' });
  await page.waitForTimeout(700);
  await page.evaluate(AXE_SRC);
  const res = await page.evaluate(`(async () => await window.axe.run(document, { runOnly: ['color-contrast'] }))()`) as { violations: Array<{ nodes: Array<{ target: string[]; failureSummary?: string }> }> };
  const n = res.violations.reduce((a, v) => a + v.nodes.length, 0);
  console.log(`=== / @${width} ${theme} → ${n} nodes`);
  for (const v of res.violations) for (const x of v.nodes.slice(0, 3)) console.log('   ', JSON.stringify(x.target[0]).slice(0, 80), '|', (x.failureSummary || '').split('\n').slice(-1)[0].trim().slice(0, 110));
  await ctx.close();
}
await browser.close();
