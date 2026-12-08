/**
 * lane1-sweep.mjs — the full responsive/a11y sweep (lane 1 · P6-S21).
 * For each surface × width × theme: h-scroll check, console errors,
 * CLS estimate (two rAF layout sample), focus-ring presence, and
 * forced-colors/reduced-motion passes on one width. Writes
 * docs-ready JSON to scripts/sweep/report.json.
 */
import { chromium } from '/home/z/my-project/node_modules/playwright-core/index.mjs';
import { mkdirSync, writeFileSync, readFileSync } from 'node:fs';

const { installMockApi, seedSession, ROLE_USERS } = await import(
  '/home/z/my-project/scripts/lane1-fixtures-bundle.dist.mjs'
);

const SURFACES = [
  { route: '/admin/dashboard', role: 'ADMIN', name: 'admin-dashboard' },
  { route: '/admin/teachers', role: 'ADMIN', name: 'admin-teachers' },
  { route: '/admin/courses', role: 'ADMIN', name: 'admin-courses' },
  { route: '/owner', role: 'OWNER', name: 'owner' },
  { route: '/institution', role: 'OWNER', name: 'institution' },
  { route: '/quality/dashboard', role: 'QUALITY', name: 'quality' },
  { route: '/settings', role: 'ADMIN', name: 'settings' },
  { route: '/__design', role: 'ADMIN', name: 'design' },
];
const WIDTHS = [280, 320, 360, 390, 430, 768, 1024, 1280, 1440, 1920, 2560];
const THEMES = ['light', 'dark'];

const browser = await chromium.launch({
  executablePath: '/home/z/.cache/ms-playwright/chromium-1200/chrome-linux64/chrome',
  args: ['--no-sandbox', '--disable-dev-shm-usage', '--force-color-profile=srgb'],
});
const results = [];

async function capture({ route, role, name }, width, theme, extra = {}) {
  const ctx = await browser.newContext({
    viewport: { width, height: width < 500 ? 844 : 900 },
    isMobile: width < 500,
    hasTouch: width < 500,
    colorScheme: theme,
    ...extra,
  });
  const page = await ctx.newPage();
  const user = role !== 'guest' ? ROLE_USERS[role] : null;
  if (user) {
    await seedSession(ctx, user, { theme, selectedInstitution: role !== 'STUDENT' && role !== 'TEACHER' });
  }
  await installMockApi(ctx, { sessionUser: user, overrides: [], selectedInstitution: role !== 'STUDENT' && role !== 'TEACHER' });
  await page.addInitScript(() => {
    try { sessionStorage.setItem('ulara-intro-skip', '1'); } catch {}
    try { localStorage.setItem('ulara-intro-skip', '1'); } catch {}
  });
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text().slice(0, 120)); });
  page.on('pageerror', (e) => errors.push(String(e).slice(0, 120)));
  let row = { name, width, theme, ...extra };
  try {
    await page.goto(`http://localhost:5180${route}`, { waitUntil: 'domcontentloaded', timeout: 45000 });
    await page.waitForLoadState('networkidle', { timeout: 15000 }).catch(() => {});
    await page.evaluate((t) => document.documentElement.setAttribute('data-theme', t), theme);
    await page.waitForTimeout(700);
    // CLS estimate: sample layout shifts via performance entries
    const cls = await page.evaluate(() => new Promise((resolve) => {
      let sum = 0;
      try {
        const po = new PerformanceObserver((l) => {
          for (const e of l.getEntries()) if (!e.hadRecentInput) sum += e.value;
        });
        po.observe({ type: 'layout-shift', buffered: true });
        setTimeout(() => { po.disconnect(); resolve(Number(sum.toFixed(4))); }, 500);
      } catch { resolve(-1); }
    }));
    const health = await page.evaluate(() => {
      const d = document.documentElement;
      return { sw: d.scrollWidth, cw: d.clientWidth, hscroll: d.scrollWidth > d.clientWidth + 1 };
    });
    // focus ring presence: tab to first focusable, check outline/box-shadow
    await page.keyboard.press('Tab');
    const ring = await page.evaluate(() => {
      const el = document.activeElement;
      if (!el) return false;
      const cs = getComputedStyle(el);
      return cs.outlineStyle !== 'none' || (cs.boxShadow && cs.boxShadow !== 'none');
    });
    row = { ...row, ...health, cls, ring, consoleErrors: errors.length, firstError: errors[0] || null };
  } catch (e) {
    row = { ...row, error: String(e).slice(0, 200) };
  }
  await ctx.close();
  return row;
}

for (const s of SURFACES) {
  for (const w of WIDTHS) {
    for (const t of THEMES) {
      results.push(await capture(s, w, t));
      process.stdout.write(`.`);
    }
  }
  // forced-colors + reduced-motion at 390 light
  results.push(await capture(s, 390, 'light', { forcedColors: 'active' }));
  results.push(await capture(s, 390, 'light', { reducedMotion: 'reduce' }));
  process.stdout.write(`\n${s.name} done\n`);
}
await browser.close();

mkdirSync('/home/z/my-project/scripts/sweep', { recursive: true });
writeFileSync('/home/z/my-project/scripts/sweep/report.json', JSON.stringify(results, null, 1));
const bad = results.filter((r) => r.hscroll || r.error || (r.consoleErrors ?? 0) > 0 || (r.cls ?? 0) > 0.05);
const noRing = results.filter((r) => r.ring === false);
console.log(`\nswept ${results.length} cells`);
console.log(`FAIL cells: ${bad.length}`);
bad.slice(0, 20).forEach((r) => console.log(JSON.stringify(r)));
console.log(`no-focus-ring cells: ${noRing.length}`);
noRing.slice(0, 10).forEach((r) => console.log(JSON.stringify({ name: r.name, width: r.width, theme: r.theme })));
const maxCls = Math.max(...results.map((r) => r.cls ?? 0));
console.log(`max CLS estimate: ${maxCls}`);
