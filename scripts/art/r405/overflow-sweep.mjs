/**
 * r405 W6 — overflow-only sweep: every screen × narrow viewports,
 * no screenshots. Prints any horizontal overflow (scrollWidth >
 * clientWidth) as a row. Writes
 * ~/ulara-evidence/r405/public/w6-overflow.json.
 *
 *   scripts/art/r404/serve-and.sh 5175 -- npx tsx scripts/art/r405/overflow-sweep.mjs
 */
import { writeFile, mkdir } from 'node:fs/promises';
import path from 'node:path';

import { launch, boot, settle } from './lib.mjs';
import { SCREENS } from './screens.mjs';

const baseURL = process.argv[2] ?? process.env.BASE_URL ?? 'http://localhost:5173';
const VPS = [
  { name: '360x800', width: 360, height: 800 },
  { name: '390x844', width: 390, height: 844 },
  { name: '430x932', width: 430, height: 932 },
  { name: '768x1024', width: 768, height: 1024 },
];

const rows = [];
const browser = await launch();
try {
  for (const vp of VPS) {
    const byRole = new Map();
    for (const s of SCREENS) {
      const key = s.role ?? null;
      if (!byRole.has(key)) byRole.set(key, []);
      byRole.get(key).push(s);
    }
    for (const [role, screens] of byRole) {
      const { context, page } = await boot(browser, {
        baseURL, role, theme: 'light', viewport: { width: vp.width, height: vp.height },
      });
      for (const s of screens) {
        try {
          await page.goto(s.route, { waitUntil: 'load', timeout: 30000 });
          await settle(page);
          const overflow = await page.evaluate(
            () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
          );
          rows.push({ id: s.id, route: s.route, viewport: vp.name, overflowPx: overflow });
          if (overflow > 0) console.log(`✗ ${s.id} ${vp.name} overflow=${overflow}px`);
        } catch (e) {
          rows.push({ id: s.id, route: s.route, viewport: vp.name, error: String(e).slice(0, 120) });
          console.log(`ERR ${s.id} ${vp.name}`);
        }
      }
      await context.close();
    }
  }
} finally {
  await browser.close();
}
const outDir = process.env.HOME + '/ulara-evidence/r405/public';
await mkdir(outDir, { recursive: true });
await writeFile(path.join(outDir, 'w6-overflow.json'), JSON.stringify({ generatedAt: new Date().toISOString(), rows }, null, 2));
const bad = rows.filter((r) => (r.overflowPx ?? 0) > 0 || r.error);
console.log(`SWEEP done — ${rows.length} checks, ${bad.length} problems`);
