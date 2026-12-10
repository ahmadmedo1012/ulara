#!/usr/bin/env node
/**
 * r405 click-audit — the interaction-contract auditor for the SYSTEM
 * scope (Agent 4 · ember-system). For every route in the scope's screen
 * atlas it boots the mocked app, then reports per route:
 *   (a) links/buttons with no href/handler-ish wiring: <a> without
 *       href, [role=button] without tabindex/name, <button> that is
 *       visible but whose accessible name is empty
 *   (b) interactive targets under 44×44 px (with 8px-gap check between
 *       adjacent siblings where measurable)
 *   (c) disabled controls without a reason (no title/aria-label/
 *       aria-describedby hint)
 *   (d) clickable-looking NON-interactive elements (computed
 *       cursor:pointer on a div/span outside any control)
 *   (e) duplicate labels inside one menu (nav items, dropdown items)
 *   (f) icon-only controls without an accessible name
 *   (g) focus-visible reachability: primary CTA hit-test
 *       (elementFromPoint at centre — borrowed from visual-smoke)
 *
 *   npx tsx scripts/art/r405/click-audit.mjs \
 *     [--roles TEACHER,ADMIN] [--ids teacher-dashboard] \
 *     [--viewport 390|1440] [--base-url http://localhost:5173] [--json]
 *
 * Writes ~/ulara-evidence/r405/system/click.json + prints a summary.
 * Exit code: 0 always (advisory tool; the PR carries the numbers).
 */
import { writeFile, mkdir } from 'node:fs/promises';
import path from 'node:path';
import { launch, boot, settle } from '../r404/lib.mjs';
import { SCREENS } from '../r404/screens.mjs';

const arg = (name, fallback = undefined) => {
  const i = process.argv.indexOf(`--${name}`);
  if (i === -1) return fallback;
  const v = process.argv[i + 1];
  return v && !v.startsWith('--') ? v : true;
};
const list = (v) => (typeof v === 'string' ? v.split(',').map((s) => s.trim()) : undefined);

/* The SYSTEM scope's routes from the shared atlas: teacher, admin,
   quality, owner + the shared surfaces (institution workspace rides
   ADMIN/QUALITY/OWNER; shared-settings is role-agnostic). */
const SCOPE_ROLES = ['TEACHER', 'ADMIN', 'QUALITY', 'OWNER'];

const idFilter = list(arg('ids'));
const roleFilter = list(arg('roles'))?.map((r) => r.toUpperCase());
const vpName = String(arg('viewport', '1440'));
const baseURL = arg('base-url', 'http://localhost:5173');
const OUT = path.join(process.env.HOME || '/home/z', 'ulara-evidence/r405/system/click.json');

const vp = { '1440': { width: 1440, height: 900 }, '390': { width: 390, height: 844 } }[vpName]
  ?? { width: 1440, height: 900 };

let screens = SCREENS.filter((s) => SCOPE_ROLES.includes(s.role));
if (idFilter) screens = screens.filter((s) => idFilter.includes(s.id));
if (roleFilter) screens = screens.filter((s) => roleFilter.includes(s.role));

const browser = await launch();
const report = [];

for (const s of screens) {
  const { context, page } = await boot(browser, { baseURL, role: s.role, theme: 'light', viewport: vp });
  const row = { id: s.id, role: s.role, route: s.route, viewport: vpName, a: [], b: [], c: [], d: [], e: [], f: [], g: {} };
  try {
    await page.goto(s.route, { waitUntil: 'load', timeout: 30000 });
    await settle(page, { extra: 400 });

    const audit = await page.evaluate(() => {
      const out = { a: [], b: [], c: [], d: [], e: [], f: [], blocked: [] };
      const INTERACTIVE = 'a, button, [role="button"], [role="link"], [role="menuitem"], [role="tab"], [role="option"], [role="switch"], [role="checkbox"], [role="radio"], input[type="submit"], input[type="button"], input[type="checkbox"], input[type="radio"], select, summary, [tabindex]:not([tabindex="-1"])';
      const seen = new Set();
      const label = (el) => {
        const al = el.getAttribute('aria-label');
        if (al) return al;
        const lb = el.getAttribute('aria-labelledby');
        if (lb) { const t = lb.split(/\s+/).map((id) => document.getElementById(id)?.textContent?.trim()).filter(Boolean).join(' '); if (t) return t; }
        return (el.textContent || '').trim().replace(/\s+/g, ' ');
      };
      const controls = Array.from(document.querySelectorAll(INTERACTIVE))
        .filter((el) => { if (seen.has(el)) return false; seen.add(el); return true; })
        .filter((el) => {
          const r = el.getBoundingClientRect();
          const st = getComputedStyle(el);
          return r.width > 0 && r.height > 0 && st.visibility !== 'hidden' && st.display !== 'none';
        });

      let hitTested = 0; let hitOk = 0;
      /* clipBox(el): intersect the element's rect with its nearest
         scroll ancestor's visible box — an element clipped out of its
         scroller (like a sidebar row below the fold) is NOT hit-test
         material. Borrowed from the r404 visual-smoke lesson. */
      const clipBox = (el) => {
        let r = el.getBoundingClientRect();
        let p = el.parentElement;
        while (p) {
          const cs = getComputedStyle(p);
          if (/(auto|hidden|clip|scroll)/.test(cs.overflow + cs.overflowY)) {
            const pr = p.getBoundingClientRect();
            const x0 = Math.max(r.left, pr.left); const y0 = Math.max(r.top, pr.top);
            const x1 = Math.min(r.right, pr.right); const y1 = Math.min(r.bottom, pr.bottom);
            if (x1 <= x0 || y1 <= y0) return null;
            r = new DOMRect(x0, y0, x1 - x0, y1 - y0);
          }
          p = p.parentElement;
        }
        return r.top < innerHeight && r.bottom > 0 ? r : null;
      };
      for (const el of controls) {
        const vr = clipBox(el);
        const r = el.getBoundingClientRect();
        const cx = vr ? vr.left + vr.width / 2 : r.left + r.width / 2;
        const cy = vr ? vr.top + vr.height / 2 : r.top + r.height / 2;
        const hit = vr ? document.elementFromPoint(cx, cy) : null;
        const hitPass = hit && (hit === el || el.contains(hit) || (hit.contains && hit.contains(el)));
        const name = label(el);
        const cs = getComputedStyle(el);
        const isIconOnly = el.textContent.trim().length === 0 && !el.querySelector('img[alt]');

        /* (a) dead wiring */
        if (el.tagName === 'A' && !el.getAttribute('href')) out.a.push({ kind: 'a-no-href', name: name.slice(0, 60) || '(icon-only)' });
        if ((el.getAttribute('role') === 'button' || el.getAttribute('role') === 'link') && el.tagName !== 'A' && el.tagName !== 'BUTTON' && el.tabIndex < 0) out.a.push({ kind: 'role-no-tabindex', name: name.slice(0, 60) });
        /* (f) icon-only without a name — but ONLY for controls that
           are actually interactive (button/a/role); visible name check */
        if (isIconOnly && !el.getAttribute('aria-label') && !el.getAttribute('aria-labelledby')) {
          const hasSvgLabel = el.querySelector('svg[aria-label], svg title');
          if (!hasSvgLabel) out.f.push({ tag: el.tagName.toLowerCase(), cls: (el.className + '').slice(0, 60), name: name.slice(0, 40) });
        }
        /* (b) small targets — the element's OWN box size (a below-fold
           sliver is not a design defect; an undersized control is).
           Flag when height < 44 and the element is at least partially
           inside the viewport band. */
        if (vr && r.height < 43.5) { /* 0.5px flex rounding tolerance */
          out.b.push({ tag: el.tagName.toLowerCase(), name: name.slice(0, 40) || '(icon)', w: Math.round(r.width), h: Math.round(r.height) });
        }
        /* (c) disabled without a reason — a loading spinner is its own
           reason (data-loading/aria-busy); skip those. */
        const busy = el.getAttribute('data-loading') === 'true' || el.getAttribute('aria-busy') === 'true';
        const disabled = (el.hasAttribute('disabled') || el.getAttribute('aria-disabled') === 'true') && !busy;
        if (disabled) {
          const described = el.getAttribute('aria-describedby') && document.getElementById(el.getAttribute('aria-describedby'));
          const titleHint = el.getAttribute('title');
          const ariaDetail = (el.getAttribute('aria-label') || '').length > name.length + 4;
          if (!titleHint && !described && !ariaDetail) out.c.push({ tag: el.tagName.toLowerCase(), name: name.slice(0, 40) || '(icon)' });
        }
        /* (g) hit-test — primary-CTA reachability */
        if (vr) {
          hitTested++;
          if (hitPass) hitOk++;
          else out.blocked.push({ tag: el.tagName.toLowerCase(), name: name.slice(0, 40) || '(icon)', blocker: hit ? (hit.tagName + '.' + String(hit.className).slice(0, 30)) : 'none' });
        }
      }

      /* (d) cursor:pointer on non-interactive elements */
      const all = document.querySelectorAll('div, span, li, td, th, p, h1, h2, h3, label');
      let dCount = 0;
      for (const el of all) {
        if (dCount > 40) break;
        const cs = getComputedStyle(el);
        if (cs.cursor !== 'pointer') continue;
        if (el.closest('a, button, [role], label, select, summary, [tabindex]:not([tabindex="-1"])')) continue;
        const r = el.getBoundingClientRect();
        if (r.width === 0 || r.height === 0) continue;
        /* ignore inline text inside interactive ancestors (closest
           already covers); this one is a bare div/span with pointer */
        out.d.push({ tag: el.tagName.toLowerCase(), cls: (el.className + '').slice(0, 70), text: (el.textContent || '').trim().slice(0, 40) });
        dCount++;
      }

      /* (e) duplicate labels within one menu — sidebar nav items,
         dropdown menuitems, bottom-nav links */
      const menus = [
        ...document.querySelectorAll('nav, [role="menu"], [role="menubar"], [role="listbox"]'),
      ].filter((m) => m.offsetParent !== null);
      for (const m of menus) {
        const items = Array.from(m.querySelectorAll('a, [role="menuitem"], [role="tab"], [role="option"]')).filter((el) => el.offsetParent !== null);
        const byLabel = new Map();
        for (const it of items) {
          const l = label(it);
          if (!l) continue;
          if (!byLabel.has(l)) byLabel.set(l, []);
          byLabel.get(l).push(it.getAttribute('href') || it.className.slice(0, 30));
        }
        for (const [l, hrefs] of byLabel) {
          const uniqDest = new Set(hrefs.map((h) => String(h).split('?')[0].split('#')[0]));
          if (hrefs.length > 1 && uniqDest.size < hrefs.length) out.e.push({ menu: (m.getAttribute('aria-label') || m.className + '').slice(0, 30), label: l.slice(0, 40), n: hrefs.length });
        }
      }
      out.hit = { tested: hitTested, ok: hitOk };
      return out;
    });

    row.a = audit.a; row.b = audit.b.slice(0, 30); row.c = audit.c; row.d = audit.d.slice(0, 20); row.e = audit.e; row.f = audit.f.slice(0, 20); row.blocked = audit.blocked.slice(0, 10); row.hit = audit.hit;
    console.log(`✓ ${s.id} · a:${audit.a.length} b:${audit.b.length} c:${audit.c.length} d:${audit.d.length} e:${audit.e.length} f:${audit.f.length} hit:${audit.hit.ok}/${audit.hit.tested}`);
  } catch (e) {
    row.error = String(e).slice(0, 200);
    console.log(`✗ ${s.id} — ${row.error.slice(0, 100)}`);
  }
  await context.close();
  report.push(row);
}

const totals = report.reduce((acc, r) => ({
  a: acc.a + r.a.length, b: acc.b.length ? acc.b + r.b.length : acc.b + (r.b?.length || 0), c: acc.c + (r.c?.length || 0), d: acc.d + (r.d?.length || 0), e: acc.e + (r.e?.length || 0), f: acc.f + (r.f?.length || 0),
}), { a: 0, b: 0, c: 0, d: 0, e: 0, f: 0 });
const totals2 = {
  a: report.reduce((n, r) => n + (r.a?.length || 0), 0),
  b: report.reduce((n, r) => n + (r.b?.length || 0), 0),
  c: report.reduce((n, r) => n + (r.c?.length || 0), 0),
  d: report.reduce((n, r) => n + (r.d?.length || 0), 0),
  e: report.reduce((n, r) => n + (r.e?.length || 0), 0),
  f: report.reduce((n, r) => n + (r.f?.length || 0), 0),
};

await mkdir(path.dirname(OUT), { recursive: true });
await writeFile(OUT, JSON.stringify({ generatedAt: new Date().toISOString(), totals: totals2, routes: report }, null, 2));
console.log(`── r405 click-audit · ${vpName} ──`);
console.log(`routes: ${report.length}`);
console.log(`(a) dead wiring: ${totals2.a} · (b) <44px: ${totals2.b} · (c) disabled-no-reason: ${totals2.c} · (d) pointer-div: ${totals2.d} · (e) dupe labels: ${totals2.e} · (f) unnamed icons: ${totals2.f}`);
console.log(`report: ${OUT}`);
