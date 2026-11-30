/**
 * D09 (r379) — which CSS rule wins a box property on an element:
 * walks document.styleSheets (plain-JS string — tsx would rewrite a
 * function literal with the __name helper).
 */
import { chromium } from 'playwright';
import { installMockApi, seedSession } from '../../../../frontend/tests/e2e/fixtures/mock-transport.ts';
import { ROLE_USERS } from '../../../../frontend/tests/e2e/fixtures/api-fixtures.ts';

const base = 'http://127.0.0.1:4173';
const route = process.argv[2] ?? '/admin/courses';
const role = (process.argv[3] ?? 'ADMIN') as keyof typeof ROLE_USERS | 'guest';
const selector = process.argv[4] ?? '.btn.ghost.sm';
const prop = process.argv[5] ?? 'min-block-size';

const RULES_JS = `(function (args) {
  var sel = args.sel;
  var all = document.querySelectorAll(sel);
  var idx = args.nth || 0;
  var el = all[Math.min(idx, all.length - 1)];
  if (!el) return [{ miss: sel }];
  window.__elText = (el.textContent || '').trim().slice(0, 30);
  var out = [];
  function walk(rules, sheet, prefix) {
    for (var i = 0; i < rules.length; i++) {
      var rule = rules[i];
      if (rule instanceof CSSMediaRule) {
        if (!rule.media.matches) continue;
        walk(rule.cssRules, sheet, prefix + '(' + rule.media.mediaText + ') ');
      } else if (typeof CSSLayerBlockRule !== 'undefined' && rule instanceof CSSLayerBlockRule) {
        walk(rule.cssRules, sheet, prefix + '@layer[' + rule.name + '] ');
      } else if (rule instanceof CSSStyleRule) {
        var t = rule.cssText;
        var prop = args.prop || '';
        if (prop !== '*ALL*' && t.indexOf('height') === -1) continue;
        try {
          if (el.matches(rule.selectorText)) {
            out.push({ sheet: sheet, where: prefix + rule.selectorText.slice(0, 70), text: t.slice(0, 240) });
          }
        } catch (e) { /* bad selector */ }
      }
    }
  }
  for (var s = 0; s < document.styleSheets.length; s++) {
    var sh = document.styleSheets[s];
    try { walk(sh.cssRules, (sh.href || '?').split('/').pop(), ''); } catch (e) {}
  }
  return out;
})`;

const browser = await chromium.launch({ channel: 'chrome' });
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, locale: 'ar-LY' });
const user = role === 'guest' ? null : ROLE_USERS[role];
const selectedInstitution = role === 'ADMIN';
await installMockApi(ctx, { sessionUser: user as never, selectedInstitution });
await seedSession(ctx, user as never, { theme: 'light', selectedInstitution });
const page = await ctx.newPage();
await page.goto(`${base}${route}`, { waitUntil: 'networkidle', timeout: 30_000 });
await page.waitForTimeout(600);
const nth = Number(process.argv[6] ?? 0);
const dump = (await page.evaluate(`${RULES_JS}({ sel: ${JSON.stringify(selector)}, prop: ${JSON.stringify(prop)}, nth: ${nth} })`)) as unknown[];
const text = (await page.evaluate(`window.__elText || ''`)) as string;
console.log('element text:', text);
console.log(JSON.stringify(dump, null, 1));
await browser.close();
