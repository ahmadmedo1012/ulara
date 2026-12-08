/**
 * lane1-contrast-probe.mjs — pinpoint the remaining AA failures the
 * sweep flagged (axe-core console lines carry selector context only
 * partially, so we walk every text node and compute contrast).
 * Prints: surface, selector, fg, bg, ratio for every pair < 4.5.
 */
import { chromium } from '/home/z/my-project/node_modules/playwright-core/index.mjs';

const { installMockApi, seedSession, ROLE_USERS } = await import(
  '/home/z/my-project/scripts/lane1-fixtures-bundle.dist.mjs'
);

const SURFACES = [
  { route: '/admin/dashboard', role: 'ADMIN', name: 'admin-dashboard' },
  { route: '/admin/courses', role: 'ADMIN', name: 'admin-courses' },
  { route: '/owner', role: 'OWNER', name: 'owner' },
  { route: '/quality/dashboard', role: 'QUALITY', name: 'quality' },
  { route: '/__design', role: 'ADMIN', name: 'design' },
];

const browser = await chromium.launch({
  executablePath: '/home/z/.cache/ms-playwright/chromium-1200/chrome-linux64/chrome',
  args: ['--no-sandbox', '--disable-dev-shm-usage'],
});

function lum(r, g, b) {
  const f = (c) => { c /= 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
  return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
}
function ratio(fg, bg) {
  const l1 = lum(...fg), l2 = lum(...bg);
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
}

for (const s of SURFACES) {
  for (const theme of ['light', 'dark']) {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 }, colorScheme: theme });
    const page = await ctx.newPage();
    const user = ROLE_USERS[s.role];
    await seedSession(ctx, user, { theme, selectedInstitution: true });
    await installMockApi(ctx, { sessionUser: user, overrides: [], selectedInstitution: true });
    await page.addInitScript(() => {
      try { sessionStorage.setItem('ulara-intro-skip', '1'); } catch {}
      try { localStorage.setItem('ulara-intro-skip', '1'); } catch {}
    });
    await page.goto(`http://localhost:5180${s.route}`, { waitUntil: 'domcontentloaded', timeout: 45000 });
    await page.waitForLoadState('networkidle', { timeout: 15000 }).catch(() => {});
    await page.evaluate((t) => document.documentElement.setAttribute('data-theme', t), theme);
    await page.waitForTimeout(600);
    const fails = await page.evaluate((proto) => {
      const { ratio } = Object.fromEntries([[ 'ratio', null ]]);
      function lum(r, g, b) {
        const f = (c) => { c /= 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
        return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
      }
      function contrast(fg, bg) {
        const l1 = lum(...fg), l2 = lum(...bg);
        return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
      }
      function parse(c) {
        const m = c.match(/rgba?\(([\d.]+),\s*([\d.]+),\s*([\d.]+)(?:,\s*([\d.]+))?\)/);
        if (!m) return null;
        return { r: +m[1], g: +m[2], b: +m[3], a: m[4] === undefined ? 1 : +m[4] };
      }
      function blend(fg, bg) {
        const a = fg.a;
        return [fg.r * a + bg.r * (1 - a), fg.g * a + bg.g * (1 - a), fg.b * a + bg.b * (1 - a)];
      }
      function bgOf(el) {
        let node = el;
        while (node && node !== document.documentElement) {
          const c = parse(getComputedStyle(node).backgroundColor);
          if (c && c.a > 0.5) return c;
          node = node.parentElement;
        }
        const root = parse(getComputedStyle(document.documentElement).backgroundColor);
        return root || { r: 255, g: 255, b: 255, a: 1 };
      }
      const out = [];
      const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      const seen = new Set();
      let n;
      while ((n = walker.nextNode())) {
        const el = n.parentElement;
        if (!el || !n.textContent.trim()) continue;
        const cs = getComputedStyle(el);
        if (cs.visibility === 'hidden' || cs.display === 'none' || parseFloat(cs.opacity) < 0.4) continue;
        const size = parseFloat(cs.fontSize);
        const weight = parseInt(cs.fontWeight) || 400;
        const large = size >= 24 || (size >= 18.66 && weight >= 700);
        const fg = parse(cs.color);
        if (!fg) continue;
        const bg = bgOf(el);
        const blendedFg = blend(fg, { r: bg.r, g: bg.g, b: bg.b, a: 1 });
        const r = contrast(blendedFg.map(Math.round), [bg.r, bg.g, bg.b]);
        const need = large ? 3 : 4.5;
        if (r < need - 0.01) {
          const cls = (typeof el.className === 'string' ? el.className : '').slice(0, 70);
          const key = `${cls}|${cs.color}|${r.toFixed(2)}`;
          if (!seen.has(key)) {
            seen.add(key);
            out.push({
              cls,
              tag: el.tagName.toLowerCase(),
              text: n.textContent.trim().slice(0, 30),
              fg: cs.color,
              bg: `rgb(${Math.round(bg.r)},${Math.round(bg.g)},${Math.round(bg.b)})`,
              ratio: +r.toFixed(2),
              size,
            });
          }
        }
      }
      return out.slice(0, 25);
    }, theme);
    console.log(`\n=== ${s.name} ${theme}: ${fails.length} failing pairs ===`);
    fails.forEach((f) => console.log(JSON.stringify(f)));
    await ctx.close();
  }
}
await browser.close();
