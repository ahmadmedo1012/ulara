import { chromium } from 'playwright';
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, colorScheme: 'light' });
const page = await ctx.newPage();
await page.goto('http://localhost:4173/', { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(2500);
const out = await page.evaluate(() => {
  return [...document.querySelectorAll('i')].filter(el => (el.textContent ?? '').trim() === '.').map(el => {
    const cs = getComputedStyle(el);
    const r = el.getBoundingClientRect();
    // find matching color rules
    const hits = [];
    for (const sheet of document.styleSheets) {
      let list; try { list = sheet.cssRules; } catch { continue; }
      const walk = (rules) => { for (const rule of rules) {
        if (rule.cssRules && rule.cssRules.length) { walk(rule.cssRules); continue; }
        if (!rule.selectorText || !rule.style?.color) continue;
        let m = false; try { m = el.matches(rule.selectorText); } catch {}
        if (m) hits.push(`${rule.selectorText.slice(0,70)} → ${rule.style.color}`);
      } };
      walk(list);
    }
    return { cls: String(el.className), w: Math.round(r.width), h: Math.round(r.height), fs: cs.fontSize, color: cs.color,
      parentCls: String(el.parentElement?.className ?? '').slice(0, 40), hits: hits.slice(0, 8) };
  });
});
console.log(JSON.stringify(out, null, 1));
await browser.close();
