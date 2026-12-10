import { launch, boot, settle } from '../r404/lib.mjs';
const browser = await launch();
const { context, page } = await boot(browser, { baseURL: 'http://localhost:5174', role: 'TEACHER', viewport: { width: 1440, height: 900 } });
await page.goto('/teacher/profile', { waitUntil: 'load' });
await settle(page, { extra: 300 });
const info = await page.evaluate(() => {
  const main = document.querySelector('.content-inner') || document.body;
  return Array.from(main.querySelectorAll('h1,h2,h3')).map((el) => ({
    tag: el.tagName, text: el.textContent.trim().slice(0, 40), cls: String(el.className).slice(0, 30),
  }));
});
console.log(JSON.stringify(info.filter(x => x.tag === 'H2' || x.tag === 'H1')));
await browser.close();
