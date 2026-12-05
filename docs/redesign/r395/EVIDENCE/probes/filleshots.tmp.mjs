import { chromium } from 'playwright';
const BASE = 'http://127.0.0.1:5322';
const mockMod = await import('/tmp/r395-reviews/fixtures-bundle.mjs');
const apiMod = await import('/tmp/r395-reviews/api-fixtures-bundle.mjs');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, locale: 'ar', deviceScaleFactor: 2 });
await mockMod.installMockApi(ctx, { sessionUser: apiMod.STUDENT_USER, selectedInstitution: true });
await mockMod.seedSession(ctx, apiMod.STUDENT_USER, { selectedInstitution: true, theme: 'dark' });
await ctx.addInitScript(() => { try { sessionStorage.setItem('ulara-intro-skip', '1'); } catch {} });
const page = await ctx.newPage();
await page.goto(BASE + '/student/profile', { waitUntil: 'domcontentloaded', timeout: 30000 });
await sleep(3200);
const meter = page.locator('.r305p-hero-meter');
await meter.screenshot({ path: '/tmp/r395-reviews/round0b-producer/fix-profile-meter-70.png' });
// the academic-info email seat
const mails = page.locator('.r305p-hero-mail, [class*="mail"]');
console.log('mail seats:', await mails.count());
const emailEls = await page.evaluate(() => {
  const out = [];
  for (const el of document.querySelectorAll('bdi, span, td, p, div')) {
    if (el.children.length === 0 && /@/.test(el.textContent || '')) {
      const r = el.getBoundingClientRect();
      out.push({ cls: String(el.className).slice(0, 60), txt: el.textContent.slice(0, 50), dir: el.dir || null, tag: el.tagName, w: Math.round(r.width) });
    }
  }
  return out;
});
console.log(JSON.stringify(emailEls, null, 1));
await browser.close();
