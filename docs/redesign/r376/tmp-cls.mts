import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { chromium } from 'playwright';
import { installMockApi, seedSession } from '../../../frontend/tests/e2e/fixtures/mock-transport.ts';
const INIT_SRC = readFileSync(resolve(import.meta.dirname, 'init-page.js'), 'utf8');
const browser = await chromium.launch();
for (const [route, width, theme] of [['/institution/research', 768, 'dark'], ['/institution/quality', 1024, 'light'], ['/institution/research', 1024, 'light']] as const) {
  const ctx = await browser.newContext({ viewport: { width, height: 900 }, locale: 'ar-LY', colorScheme: theme });
  await installMockApi(ctx, { sessionUser: null as never, selectedInstitution: false });
  await seedSession(ctx, null as never, { theme, selectedInstitution: false });
  await ctx.addInitScript({ content: INIT_SRC });
  const page = await ctx.newPage();
  await page.addInitScript(() => {
    (window as never as { __cls: unknown[] }).__cls = [];
    new PerformanceObserver((l) => {
      for (const e of l.getEntries() as PerformanceEntry[]) {
        const s = e as unknown as { value: number; sources: Array<{ node: { className?: string; tagName?: string; outerHTML?: string }; previousRect: DOMRect; currentRect: DOMRect }> };
        if (s.value > 0.001) (window as never as { __cls: unknown[] }).__cls.push({ t: Math.round(e.startTime),
          v: +s.value.toFixed(4),
          src: (s.sources || []).slice(0, 3).map((x) => ({
            el: (x.node?.className || x.node?.tagName || '?').toString().slice(0, 44),
            from: `${x.previousRect.width}x${x.previousRect.height}@${x.previousRect.y|0}`,
            to: `${x.currentRect.width}x${x.currentRect.height}@${x.currentRect.y|0}`,
          })),
        });
      }
    }).observe({ type: 'layout-shift', buffered: true });
  });
  await page.goto('http://127.0.0.1:5173' + route, { waitUntil: 'networkidle' });
  await page.waitForTimeout(1500);
  const cls = await page.evaluate(() => (window as never as { __cls: unknown[] }).__cls);
  console.log(`=== ${route} @${width} ${theme}`);
  console.log(JSON.stringify(cls, null, 1).slice(0, 1100));
  await ctx.close();
}
await browser.close();
