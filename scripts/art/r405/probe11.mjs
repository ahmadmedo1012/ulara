import { launch, boot, settle } from '/home/z/ulara/scripts/art/r404/lib.mjs';
const browser = await launch();
const { context, page } = await boot(browser, { baseURL: 'http://localhost:5174', role: 'TEACHER', viewport: { width: 1440, height: 900 } });
await page.goto('/teacher/dashboard', { waitUntil: 'load' });
await settle(page, { extra: 400 });
const info = await page.evaluate(() => {
  const el = Array.from(document.querySelectorAll('button.pill')).find((b) => b.textContent.includes('الكل'));
  const cs = getComputedStyle(el);
  // find the LAST matching rule in document order
  let last = null;
  const walk = (list, src) => {
    for (const r of list || []) {
      if (r.style && r.selectorText && /(^|,)\s*(\.content-inner\s+)?(\.pf-filterbar\s+)?\.pill\b/.test(r.selectorText) && /min-block-size/.test(r.style.cssText)) {
        last = { sel: r.selectorText.slice(0, 60), css: r.style.cssText.slice(0, 60), src };
      }
      if (r.cssRules) walk(r.cssRules, src + '>');
    }
  };
  for (const sheet of document.styleSheets) { try { walk(sheet.cssRules, (sheet.ownerNode?.id || sheet.href?.split('/').slice(-2).join('/') || 'inline')); } catch {} }
  return { h: Math.round(el.getBoundingClientRect().height), minH: cs.minHeight, last };
});
console.log(JSON.stringify(info, null, 2));
await browser.close();
