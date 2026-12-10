/**
 * r405 click-audit — the navigation/click contract probe for the
 * public lane (Agent 2 · ember-public). For each route in scope it
 * enumerates interactive elements in the live DOM and reports:
 *   (a) links/buttons that go nowhere (a without href, href="#", href="javascript:")
 *   (b) visible targets under 44×44 px (hit-test via elementFromPoint)
 *   (c) disabled controls without a reason (no title/aria-describedby/visible hint)
 *   (d) clickable-looking non-interactive elements (cursor:pointer, no role/handler tag)
 *   (e) duplicate visible labels inside one nav/landmark
 *   (f) icon-only controls without an accessible name
 *
 *   scripts/art/r404/serve-and.sh 5173 -- npx tsx scripts/art/r405/click-audit.mjs \
 *     [--routes /auth,/about] [--out ~/ulara-evidence/r405/public/click.json]
 */
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';

import { launch, boot, settle } from './lib.mjs';
import { SCREENS } from './screens.mjs';

function arg(name, fallback = undefined) {
  const i = process.argv.indexOf(`--${name}`);
  if (i === -1) return fallback;
  const v = process.argv[i + 1];
  return v && !v.startsWith('--') ? v : true;
}
const list = (v) => (typeof v === 'string' ? v.split(',').map((s) => s.trim()) : undefined);

const baseURL = arg('base-url', 'http://localhost:5173');
const routeFilter = list(arg('routes'));
const outPath = arg('out', process.env.HOME + '/ulara-evidence/r405/public/click.json');

const screens = SCREENS.filter((s) => !s.skip && !['brand-guide', 'plates'].includes(s.id));
const routes = routeFilter
  ? screens.filter((s) => routeFilter.some((r) => s.route.startsWith(r) || s.id === r))
  : screens;

/* The DOM probe — runs inside the page. */
const PROBE = () => {
  const results = { a: [], b: [], c: [], d: [], e: [], f: [], totals: {} };
  const CLICKABLE = 'a, button, summary, [role="button"], [role="link"], [role="tab"], [role="menuitem"], input[type="submit"], input[type="button"]';
  const els = [...document.querySelectorAll(CLICKABLE)];
  results.totals.interactive = els.length;

  const visible = (el) => {
    const r = el.getBoundingClientRect();
    if (r.width < 2 || r.height < 2) return false;
    const st = getComputedStyle(el);
    if (st.visibility === 'hidden' || st.display === 'none' || Number(st.opacity) < 0.05) return false;
    return true;
  };
  const hitTest = (el) => {
    const r = el.getBoundingClientRect();
    if (!visible(el)) return null;
    const pt = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    if (!pt) return null;
    return el.contains(pt) || pt.contains(el);
  };
  const accName = (el) =>
    (el.getAttribute('aria-label') || el.getAttribute('title') || el.textContent || '').trim();

  for (const el of els) {
    const tag = el.tagName.toLowerCase();
    const role = el.getAttribute('role');
    const label = accName(el).slice(0, 80);
    const vis = visible(el);

    if (tag === 'a') {
      const href = el.getAttribute('href');
      if (!href || href === '#' || href.startsWith('javascript:')) {
        results.a.push({ label, href, visible: vis });
      }
    }
    if (role === 'button' || role === 'link') {
      const hasHandler = tag === 'button' || tag === 'a' || el.hasAttribute('onclick') || el.hasAttribute('tabindex');
      if (!hasHandler) results.a.push({ label, role, visible: vis });
    }
    if (vis) {
      const r = el.getBoundingClientRect();
      /* hit-area padding is legal (the 44px law counts the box). Count
         an element as small only when the PAINTED box is under 44 AND
         the effective target is under 44 too. */
      const hit = hitTest(el);
      if ((r.width < 44 || r.height < 44) && hit !== false) {
        results.b.push({ label: label || `(${el.getAttribute('aria-label') || tag})`, w: Math.round(r.width), h: Math.round(r.height) });
      }
      if (!label) results.f.push({ tag, cls: (el.className || '').toString().slice(0, 60) });
      const disabled = el.disabled || el.getAttribute('aria-disabled') === 'true';
      if (disabled) {
        const reason = el.getAttribute('title') || el.getAttribute('aria-describedby')
          || (el.closest('[aria-describedby]') ? el.closest('[aria-describedby]').getAttribute('aria-describedby') : null)
          || el.parentElement?.querySelector('.field-hint, .hint, .auth-field-error, [data-disabled-reason]')?.textContent;
        if (!reason) results.c.push({ tag, label, cls: (el.className || '').toString().slice(0, 60) });
      }
    }
  }
  /* clickable-looking non-interactive: cursor pointer on div/span/li
     without a role or tabindex */
  for (const el of document.querySelectorAll('div, span, li, p')) {
    if (el.closest(CLICKABLE)) continue;
    const st = getComputedStyle(el);
    if (st.cursor === 'pointer' && !el.hasAttribute('role') && el.tabIndex !== 0 && !el.hasAttribute('onclick')) {
      const txt = (el.textContent || '').trim().slice(0, 60);
      results.d.push({ tag: el.tagName.toLowerCase(), cls: (el.className || '').toString().slice(0, 60), txt });
    }
  }
  /* duplicate labels inside one nav/landmark */
  for (const scope of document.querySelectorAll('nav, [role="navigation"], header, footer')) {
    const seen = new Map();
    for (const el of scope.querySelectorAll('a, button')) {
      if (!visible(el)) continue;
      const label = accName(el).trim();
      if (!label) continue;
      const key = `${scope.tagName}:${label}`;
      if (seen.has(key)) {
        results.e.push({ scope: scope.tagName.toLowerCase(), label, count: (seen.get(key) || 1) + 1 });
      } else seen.set(key, 1);
    }
  }
  return results;
};

const browser = await launch();
const report = [];
try {
  const byRole = new Map();
  for (const s of routes) {
    const key = s.role ?? null;
    if (!byRole.has(key)) byRole.set(key, []);
    byRole.get(key).push(s);
  }
  for (const [role, roleRoutes] of byRole) {
    const { context, page } = await boot(browser, { baseURL, role, theme: 'light' });
    for (const s of roleRoutes) {
      try {
        await page.goto(s.route, { waitUntil: 'load', timeout: 30000 });
        await settle(page, { extra: 400 });
        const r = await page.evaluate(PROBE);
        const counts = {
          a: r.a.length, b: r.b.length, c: r.c.length,
          d: r.d.length, e: r.e.length, f: r.f.length,
        };
        report.push({ id: s.id, route: s.route, counts, details: r });
        console.log(
          `${counts.a + counts.c + counts.f > 0 ? '✗' : '·'} ${s.id.padEnd(22)} a=${counts.a} b=${counts.b} c=${counts.c} d=${counts.d} e=${counts.e} f=${counts.f}`,
        );
      } catch (e) {
        report.push({ id: s.id, route: s.route, error: String(e).slice(0, 200) });
        console.log(`✗ ${s.id} — ${String(e).slice(0, 120)}`);
      }
    }
    await context.close();
  }
} finally {
  await browser.close();
}

await mkdir(path.dirname(outPath), { recursive: true });
await writeFile(outPath, JSON.stringify({ generatedAt: new Date().toISOString(), report }, null, 2));
const totals = report.reduce(
  (acc, r) => ({
    a: acc.a + (r.counts?.a || 0), b: acc.b + (r.counts?.b || 0), c: acc.c + (r.counts?.c || 0),
    d: acc.d + (r.counts?.d || 0), e: acc.e + (r.counts?.e || 0), f: acc.f + (r.counts?.f || 0),
  }),
  { a: 0, b: 0, c: 0, d: 0, e: 0, f: 0 },
);
console.log(`\nTOTALS  a(dead)=${totals.a} b(<44px)=${totals.b} c(disabled-no-reason)=${totals.c} d(fake-clickable)=${totals.d} e(dup-labels)=${totals.e} f(icon-no-name)=${totals.f}`);
console.log(`Full report → ${outPath}`);
process.exit(0);
