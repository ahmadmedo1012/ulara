import { chromium } from 'playwright';
const BASE = 'http://127.0.0.1:5322';
const mockMod = await import('/tmp/r395-reviews/fixtures-bundle.mjs');
const apiMod = await import('/tmp/r395-reviews/api-fixtures-bundle.mjs');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const browser = await chromium.launch();
for (const dark of [false, true]) {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, locale: 'ar', colorScheme: dark ? 'dark' : 'light' });
  await mockMod.installMockApi(ctx, { sessionUser: apiMod.STUDENT_USER, selectedInstitution: true });
  await mockMod.seedSession(ctx, apiMod.STUDENT_USER, { selectedInstitution: true, theme: dark ? 'dark' : 'light' });
  await ctx.addInitScript(() => { try { sessionStorage.setItem('ulara-intro-skip', '1'); } catch {} });
  const page = await ctx.newPage();
  await page.goto(BASE + '/student/profile', { waitUntil: 'domcontentloaded', timeout: 30000 });
  await sleep(3200);
  const m = await page.evaluate(() => {
    const meter = document.querySelector('.r305p-hero-meter');
    if (!meter) return 'no meter';
    const track = meter.querySelector('.progress-track');
    const fill = meter.querySelector('.progress-fill');
    const tr = track.getBoundingClientRect(), fr = fill.getBoundingClientRect();
    const cs = getComputedStyle(fill);
    return {
      headText: meter.querySelector('.r305p-hero-meter-head')?.textContent,
      track: { x: tr.x, w: tr.width }, fill: { x: fr.x, w: fr.width },
      transform: cs.transform, origin: cs.transformOrigin, dir: getComputedStyle(meter).direction,
      pct: +(fr.width / tr.width * 100).toFixed(1),
      ariaNow: track.getAttribute('aria-valuenow'),
    };
  });
  console.log(dark ? 'DARK' : 'LIGHT', JSON.stringify(m, null, 1));
  await ctx.close();
}
await browser.close();
// evidence crops appended: run once more with shots
