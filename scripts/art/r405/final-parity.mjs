/**
 * r405 final parity (ember-student) — the lane's finish-line capture:
 * the 20 most-used student screens × the extra widths the r404 atlas
 * does not cover (360 · 430 · 768 · 1024 · 1920) × light + dark, with
 * the console-error noise filter. 1440 + 390 stay the standard
 * shoot.mjs territory (already captured per wave).
 *
 *   scripts/art/r404/serve-and.sh 5173 -- npx tsx scripts/art/r405/final-parity.mjs
 *
 * Writes ~/ulara-evidence/r405/student/parity/<id>.<w>.<theme>.png and
 * a manifest with any console errors (a failing screen names itself).
 */
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { homedir } from 'node:os';
import { launch, boot, listenErrors, settle } from '../r404/lib.mjs';

const WIDTHS = [360, 430, 768, 1024, 1920];
/* The 20 most-used student surfaces (the r404 atlas ids). */
const IDS = [
  'student-dashboard', 'student-calendar', 'student-courses', 'student-course-detail',
  'student-catalog', 'student-matrix', 'student-exams', 'student-player',
  'student-library', 'student-research', 'student-ai', 'student-labs',
  'student-live', 'student-training', 'student-community', 'student-profile',
  'student-messages', 'student-alerts', 'student-payment', 'student-downloads',
];
const { SCREENS } = await import('../r404/screens.mjs');
const screens = SCREENS.filter((s) => IDS.includes(s.id));

const out = path.join(homedir(), 'ulara-evidence/r405/student/parity');
await mkdir(out, { recursive: true });

const browser = await launch();
const manifest = [];
try {
  for (const theme of ['light', 'dark']) {
    const { context, page } = await boot(browser, {
      role: 'STUDENT', theme, viewport: { width: 1440, height: 900 },
    });
    const errors = listenErrors(page);
    for (const s of screens) {
      for (const w of WIDTHS) {
        await page.setViewportSize({ width: w, height: w >= 1920 ? 1080 : w >= 768 ? 900 : 844 });
        const errBefore = errors.length;
        try {
          await page.goto(s.route, { waitUntil: 'load', timeout: 30000 });
          await settle(page, { extra: 350 });
          await page.screenshot({ path: path.join(out, `${s.id}.${w}.${theme}.png`) });
          const errs = errors.slice(errBefore);
          manifest.push({ id: s.id, w, theme, errors: errs.length });
          if (errs.length) console.log(`✗ ${s.id} ${w} ${theme}: ${errs.join(' | ')}`);
        } catch (e) {
          manifest.push({ id: s.id, w, theme, errors: 1, thrown: String(e).slice(0, 80) });
          console.log(`✗ ${s.id} ${w} ${theme} THREW`);
        }
      }
    }
    await context.close();
  }
} finally {
  await browser.close();
}
const bad = manifest.filter((m) => m.errors > 0);
console.log(`\nparity: ${manifest.length} captures · ${bad.length} with console errors`);
await writeFile(path.join(out, 'manifest.json'), JSON.stringify(manifest, null, 2));
