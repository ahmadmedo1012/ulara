#!/usr/bin/env node
/** r438-shape-hunt — find elements with off-ladder radii and the rules that paint them. */
import { chromium } from 'playwright';

const url = process.argv[2] ?? 'http://localhost:4173/app';
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
const page = await ctx.newPage();
await page.goto(url, { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(2000);
const out = await page.evaluate(() => {
  return [...document.querySelectorAll('body *')]
    .filter((el) => {
      const r = getComputedStyle(el).borderRadius;
      return r && r !== '0px' && r.includes('28px') && el.getBoundingClientRect().width > 0;
    })
    .map((el) => {
      const hits = [];
      for (const sheet of document.styleSheets) {
        let list;
        try { list = sheet.cssRules; } catch { continue; }
        const walk = (rules) => {
          for (const rule of rules) {
            if (rule.cssRules && rule.cssRules.length) { walk(rule.cssRules); continue; }
            if (!rule.selectorText || !rule.style?.borderRadius) continue;
            let m = false;
            try { m = el.matches(rule.selectorText); } catch { /* complex selector */ }
            if (m) hits.push(rule.selectorText.slice(0, 60) + ' → ' + rule.style.borderRadius);
          }
        };
        walk(list);
      }
      return {
        cls: String(el.className).slice(0, 60),
        tag: el.tagName,
        radius: getComputedStyle(el).borderRadius,
        hits: hits.slice(0, 5),
      };
    });
});
console.log(JSON.stringify(out, null, 1));
await browser.close();
