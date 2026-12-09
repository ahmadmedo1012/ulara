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

import { launch, boot, listenErrors, settle } from './lib.mjs';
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
            await page.screenshot({ path: file, animations: 'disabled', timeout: 15000 });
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
