import { chromium } from 'playwright';
import { resolve } from 'node:path';
const REPO = '/home/z/my-project/ulara';
const { installMockApi, seedSession } = await import(REPO + '/frontend/tests/e2e/fixtures/mock-transport.ts');
const { STUDENT_USER } = await import(REPO + '/frontend/tests/e2e/fixtures/api-fixtures.ts');
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, colorScheme: 'light' });
await installMockApi(ctx, { sessionUser: STUDENT_USER });
await seedSession(ctx, STUDENT_USER, { theme: 'light' });
const page = await ctx.newPage();
await page.goto('http://localhost:4173/student/dashboard', { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(2200);
const out = await page.evaluate(() => {
  const meta = [...document.querySelectorAll('.pf-page-meta')][0];
  if (!meta) return { found: false };
  const hits = [];
  for (const sheet of document.styleSheets) {
    let list; try { list = sheet.cssRules; } catch { continue; }
    const href = (sheet.ownerNode?.getAttribute?.('href') ?? sheet.ownerNode?.id ?? 'inline').split('/').pop();
    const walk = (rules, media) => { for (const r of rules) {
      if (r.cssRules && r.cssRules.length) { walk(r.cssRules, r.conditionText ?? media); continue; }
      if (!r.selectorText) continue;
      let m = false; try { m = meta.matches(r.selectorText); } catch {}
      if (m && r.style?.color) hits.push({ href, sel: r.selectorText, color: r.style.color, media: media ?? '', order: hits.length });
    } };
    walk(list);
  }
  return { computed: getComputedStyle(meta).color, theme: document.documentElement.dataset.theme, hits };
});
console.log(JSON.stringify(out, null, 1));
await browser.close();
