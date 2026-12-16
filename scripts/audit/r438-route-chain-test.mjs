import { chromium } from 'playwright';
const browser = await chromium.launch();
const ctx = await browser.newContext();
// context-level mock (like the fixture)
await ctx.route('**/api/**', async (route) => {
  await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ from: 'CONTEXT_MOCK' }) });
});
const page = await ctx.newPage();
await page.goto('http://localhost:4173/login', { waitUntil: 'domcontentloaded' }).catch(() => {});
// page-level harness handler (like the pixel route): continue() for non-css
await page.route('**/*', async (route, request) => {
  const type = request.resourceType();
  if (type === 'xhr' || type === 'fetch') return route.continue();
  return route.continue();
});
// probe
const resp = await page.evaluate(async () => {
  const r = await fetch('/api/v1/x', { headers: { Authorization: 'Bearer t' } });
  return { status: r.status, body: await r.text() };
}).catch(() => 'NO_PAGE');
console.log('with page route:', resp);
const page2 = await ctx.newPage();
await page2.goto('http://localhost:4173/login', { waitUntil: 'domcontentloaded' }).catch(() => {});
const resp2 = await page2.evaluate(async () => {
  const r = await fetch('/api/v1/x');
  return { status: r.status, body: await r.text() };
}).catch((e) => String(e).slice(0, 60));
console.log('plain page (only context route):', resp2);
await browser.close();
