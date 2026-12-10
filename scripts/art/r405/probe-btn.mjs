import { launch, boot, settle } from '../r404/lib.mjs';
const browser = await launch();
const { context, page } = await boot(browser, { baseURL: 'http://localhost:5174', role: 'ADMIN', viewport: { width: 1440, height: 900 } });
await page.goto('/admin/reports', { waitUntil: 'load' });
await settle(page, { extra: 400 });
const info = await page.evaluate(() => {
  const main = document.querySelector('.content-inner') || document.body;
  return Array.from(main.querySelectorAll('button, a[class*="btn"], [class*="cta"]')).map((el) => {
    const r = el.getBoundingClientRect();
    return { cls: String(el.className).slice(0, 40), txt: el.textContent.trim().slice(0, 24), h: Math.round(r.height), tag: el.tagName };
  }).filter(x => r0(x));
  function r0(x) { return true; }
});
console.log(JSON.stringify(info.filter(x => x.h > 0), null, 1));
await browser.close();
