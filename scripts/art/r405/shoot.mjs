/**
 * r405 shoot — capture the PUBLIC atlas (Agent 2 · ember-public).
 * Window-scrolled capture: wake (bottom→top arms the reveal engines),
 * then fullPage. Run through the r404 serve-and wrapper:
 *
 *   scripts/art/r404/serve-and.sh 5173 -- npx tsx scripts/art/r405/shoot.mjs \
 *     --out ~/ulara-evidence/r405/public/before [--ids auth-login,about] \
 *     [--viewports 1440,390] [--themes light] [--with-dark] [--base-url http://localhost:5173]
 */
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';

import { launch, boot, listenErrors, settle, capture } from './lib.mjs';
import { SCREENS, VIEWPORTS } from './screens.mjs';

function arg(name, fallback = undefined) {
  const i = process.argv.indexOf(`--${name}`);
  if (i === -1) return fallback;
  const v = process.argv[i + 1];
  return v && !v.startsWith('--') ? v : true;
}
const list = (v) => (typeof v === 'string' ? v.split(',').map((s) => s.trim()) : undefined);

const out = path.resolve(arg('out', 'art/r405/before'));
const idFilter = list(arg('ids'));
const vpFilter = list(arg('viewports'));
/* r405 · W6 — extra viewport sizes for the finish atlas:
 * --vps "360x800,430x932,1920x1080" merges custom sizes into the pass. */
const extraVps = (list(arg('vps')) ?? []).map((v) => {
  const [name, w, h] = v.split(':');
  const [width, height] = name.split('x').map(Number);
  return { name, width, height };
});
const withDark = arg('with-dark') === true;
const themes = list(arg('themes')) ?? ['light'];
const baseURL = arg('base-url', 'http://localhost:5173');

let screens = SCREENS.filter((s) => !s.skip);
if (idFilter) screens = screens.filter((s) => idFilter.includes(s.id));

const manifest = [];
const browser = await launch();

try {
  for (const vp of [...VIEWPORTS, ...extraVps]) {
    if (vpFilter && !vpFilter.includes(vp.name)) continue;
    for (const theme of themes) {
      const themeScreens =
        theme === 'dark' && !withDark ? screens.filter((s) => s.dark) : screens;
      if (themeScreens.length === 0) continue;
      const byRole = new Map();
      for (const s of themeScreens) {
        const key = s.role ?? null;
        if (!byRole.has(key)) byRole.set(key, []);
        byRole.get(key).push(s);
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
            await capture(page, file);
            const overflow = await page.evaluate(
              () =>
                document.documentElement.scrollWidth - document.documentElement.clientWidth,
            );
            manifest.push({
              id: s.id, role: role ?? 'guest', route: s.route, viewport: vp.name, theme,
              overflowPx: overflow,
              consoleErrors: errors.slice(errCount),
            });
            console.log(
              `✓ ${s.id} ${vp.name} ${theme}${overflow > 0 ? ` (overflow ${overflow}px)` : ''}`,
            );
          } catch (e) {
            manifest.push({
              id: s.id, role: role ?? 'guest', route: s.route, viewport: vp.name, theme,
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
