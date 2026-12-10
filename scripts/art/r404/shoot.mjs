/**
 * r404 shoot — capture the authenticated app's screens against the
 * r397 mock harness (seedSession + installMockApi + frozen clock),
 * WITHOUT the Playwright test runner. Run through tsx:
 *
 *   npx tsx scripts/art/r404/shoot.mjs \
 *     --out ../../art/r404/before \
 *     [--ids student-dashboard,teacher-dashboard] \
 *     [--roles STUDENT,TEACHER] [--viewports 1440,390] \
 *     [--themes light,dark] [--with-dark] [--base-url http://localhost:5173]
 *
 * Output: <out>/<id>.<viewport>.<theme>.png + <out>/manifest.json
 * (per-screen console errors recorded; they FAIL nothing here —
 * visual-smoke is the failing gate).
 */
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';

import { launch, boot, listenErrors, settle, FIXED_NOW_ISO } from './lib.mjs';
import { SCREENS, VIEWPORTS } from './screens.mjs';

function arg(name, fallback = undefined) {
  const i = process.argv.indexOf(`--${name}`);
  if (i === -1) return fallback;
  const v = process.argv[i + 1];
  return v && !v.startsWith('--') ? v : true;
}
const list = (v) => (typeof v === 'string' ? v.split(',').map((s) => s.trim()) : undefined);

const out = path.resolve(arg('out', 'art/r404/before'));
const idFilter = list(arg('ids'));
const roleFilter = list(arg('roles'))?.map((r) => r.toUpperCase());
const vpFilter = list(arg('viewports'));
const withDark = arg('with-dark') === true;
const themes = list(arg('themes')) ?? ['light'];
const baseURL = arg('base-url', 'http://localhost:5173');

/* r404 W4 — the PUBLIC atlas: the guest public-face screens (no role,
   no mock transport — the real public shell, window-scrolled, the
   theme store's data-theme attribute drives light/dark). Additive:
   the default app atlas below is untouched. */
const PUBLIC_SCREENS = [
  { id: 'about', route: '/about' },
  { id: 'help', route: '/help' },
  { id: 'contact', route: '/contact' },
  { id: 'app', route: '/app' },
  { id: 'campus', route: '/campus' },
  { id: 'capabilities', route: '/capabilities' },
  { id: 'colleges', route: '/colleges' },
  { id: 'legal-privacy', route: '/legal/privacy' },
  { id: 'legal-terms', route: '/legal/terms' },
  { id: 'legal-data', route: '/legal/data' },
];

if (arg('atlas') === 'public') {
  const idFilterPub = idFilter;
  let screens = PUBLIC_SCREENS;
  if (idFilterPub) screens = screens.filter((s) => idFilterPub.includes(s.id));
  const vpFilterPub = vpFilter;
  const manifest = [];
  const browser = await launch();
  try {
    for (const vp of VIEWPORTS) {
      if (vpFilterPub && !vpFilterPub.includes(vp.name)) continue;
      for (const theme of themes) {
        const context = await browser.newContext({
          baseURL,
          viewport: { width: vp.width, height: vp.height },
          timezoneId: 'UTC',
          colorScheme: theme === 'dark' ? 'dark' : 'light',
        });
        await context.addInitScript(() => {
          try {
            sessionStorage.setItem('ulara-intro-skip', '1');
          } catch { /* storage denied */ }
        });
        const page = await context.newPage();
        await page.clock.setFixedTime(FIXED_NOW_ISO);
        for (const s of screens) {
          try {
            await page.goto(s.route, { waitUntil: 'load', timeout: 30000 });
            await page.evaluate((t) => {
              document.documentElement.setAttribute('data-theme', t);
            }, theme).catch(() => {});
            await settle(page);
            /* let the world reveal engine finish its rise before the shot */
            await page.waitForTimeout(theme === 'dark' ? 500 : 300);
            const overflow = await page.evaluate(
              () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
            );
            const file = path.join(out, `${s.id}.${vp.name}.${theme}.png`);
            await mkdir(path.dirname(file), { recursive: true });
            await page.screenshot({ path: file, fullPage: true, animations: 'disabled', timeout: 20000 });
            manifest.push({ id: s.id, route: s.route, viewport: vp.name, theme, overflowPx: overflow });
            console.log(`✓ ${s.id} ${vp.name} ${theme}${overflow > 0 ? ` (overflow ${overflow}px)` : ''}`);
          } catch (e) {
            manifest.push({ id: s.id, route: s.route, viewport: vp.name, theme, error: String(e).slice(0, 300) });
            console.log(`✗ ${s.id} ${vp.name} ${theme} — ${String(e).slice(0, 140)}`);
          }
        }
        await context.close();
      }
    }
  } finally {
    await browser.close();
  }
  await mkdir(out, { recursive: true });
  await writeFile(
    path.join(out, 'manifest.json'),
    JSON.stringify({ generatedAt: new Date().toISOString(), baseURL, atlas: 'public', screens: manifest }, null, 2),
  );
  const failed = manifest.filter((m) => m.error).length;
  console.log(`\nshoot (public) done — ${manifest.length - failed}/${manifest.length} captured → ${out}`);
  process.exit(failed > 0 ? 1 : 0);
}

let screens = SCREENS;
if (idFilter) screens = screens.filter((s) => idFilter.includes(s.id));
if (roleFilter) screens = screens.filter((s) => roleFilter.includes(s.role));

const manifest = [];
const browser = await launch();

try {
  for (const vp of VIEWPORTS) {
    if (vpFilter && !vpFilter.includes(vp.name)) continue;
    for (const theme of themes) {
      // The dark pass covers the flagged top-20 (screens.mjs `dark:
      // true`) unless --with-dark widens it; light covers everything.
      const themeScreens = theme === 'dark' && !withDark
        ? screens.filter((s) => s.dark)
        : screens;
      if (themeScreens.length === 0) continue;
      const byRole = new Map();
      for (const s of themeScreens) {
        if (!byRole.has(s.role)) byRole.set(s.role, []);
        byRole.get(s.role).push(s);
      }
      for (const [role, roleScreens] of byRole) {
        const { context, page } = await boot(browser, {
          baseURL, role, theme, viewport: { width: vp.width, height: vp.height },
        });
        const errors = listenErrors(page);
        const errorsBefore = () => errors.length;

        for (const s of roleScreens) {
          const errCount = errorsBefore();
          try {
            await page.goto(s.route, { waitUntil: 'load', timeout: 30000 });
            await settle(page);
            const file = path.join(out, `${s.id}.${vp.name}.${theme}.png`);
            await mkdir(path.dirname(file), { recursive: true });
            /* The app scrolls an INNER container (.content), never the
               document — Playwright's fullPage only grows the document,
               so below-the-fold content would never be captured. With
               content-visibility:auto the initial scrollHeight can read
               as one screen until the lazy sections render, so WAKE the
               page first (bottom→top), then stitch deterministically. */
            const steps = await page.evaluate(async () => {
              const el = document.querySelector('.content');
              if (!el) return null;
              el.scrollTop = el.scrollHeight;
              await new Promise((r) => setTimeout(r, 350));
              el.scrollTop = 0;
              await new Promise((r) => setTimeout(r, 250));
              return { sh: el.scrollHeight, ch: el.clientHeight };
            });
            let wrote = false;
            if (steps && steps.sh > steps.ch + 40) {
              const n = Math.min(Math.ceil(steps.sh / steps.ch), 8);
              const parts = [];
              for (let i = 0; i < n; i++) {
                await page.evaluate((y) => {
                  const el = document.querySelector('.content');
                  if (el) el.scrollTop = y;
                }, i * steps.ch);
                await page.waitForTimeout(160);
                parts.push(await page.screenshot({ animations: 'disabled', timeout: 15000 }));
              }
              await page.evaluate(() => {
                const el = document.querySelector('.content');
                if (el) el.scrollTop = 0;
              });
              const b64 = await page.evaluate(async (b64s) => {
                const load = (src) => new Promise((resolve, reject) => {
                  const img = new Image();
                  img.onload = () => resolve(img);
                  img.onerror = () => reject(new Error('decode'));
                  img.src = `data:image/png;base64,${src}`;
                });
                const imgs = await Promise.all(b64s.map(load));
                const w = imgs[0].naturalWidth;
                const c = document.createElement('canvas');
                c.width = w;
                c.height = imgs[0].naturalHeight * imgs.length;
                const x = c.getContext('2d');
                imgs.forEach((img, i) => x.drawImage(img, 0, i * img.naturalHeight));
                return c.toDataURL('image/png').split(',')[1];
              }, parts.map((b) => b.toString('base64')));
              await writeFile(file, Buffer.from(b64, 'base64'));
              wrote = true;
            }
            if (!wrote) {
              await page.screenshot({
                path: file,
                fullPage: true,
                animations: 'disabled',
                timeout: 15000,
              });
            }
            const overflow = await page.evaluate(
              () =>
                document.documentElement.scrollWidth - document.documentElement.clientWidth,
            );
            manifest.push({
              id: s.id, role: s.role, route: s.route, viewport: vp.name, theme,
              overflowPx: overflow,
              consoleErrors: errors.slice(errCount),
            });
            console.log(
              `✓ ${s.id} ${vp.name} ${theme}${overflow > 0 ? ` (overflow ${overflow}px)` : ''}`,
            );
          } catch (e) {
            manifest.push({
              id: s.id, role: s.role, route: s.route, viewport: vp.name, theme,
              error: String(e).slice(0, 300),
              consoleErrors: errors.slice(errCount),
            });
            console.log(`✗ ${s.id} ${vp.name} ${theme} — ${String(e).slice(0, 140)}`);
          }
        }
        await context.close();
      }
    }
  }
} finally {
  await browser.close();
}

await mkdir(out, { recursive: true });
await writeFile(
  path.join(out, 'manifest.json'),
  JSON.stringify({ generatedAt: new Date().toISOString(), baseURL, screens: manifest }, null, 2),
);
const failed = manifest.filter((m) => m.error).length;
console.log(`\nshoot done — ${manifest.length - failed}/${manifest.length} captured → ${out}`);
process.exit(failed > 0 ? 1 : 0);
