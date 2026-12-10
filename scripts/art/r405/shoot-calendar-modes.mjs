/**
 * r405 (ember-student) — shoot the calendar's week + agenda views
 * (the mode tabs are one click; the stock shoot tool only lands the
 * default month mode). Output alongside after-w1 for the PR evidence.
 */
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import { launch, boot, listenErrors, settle } from '../r404/lib.mjs';

const out = path.resolve('/home/z/ulara-evidence/r405/student/after-w1');
const VPS = [
  { name: '1440', width: 1440, height: 900 },
  { name: '390', width: 390, height: 844 },
];
const browser = await launch();
const errors = [];
try {
  for (const vp of VPS) {
    for (const theme of ['light', 'dark']) {
      const { context, page } = await boot(browser, {
        role: 'STUDENT', theme, viewport: { width: vp.width, height: vp.height },
      });
      const errs = listenErrors(page);
      await page.goto('/student/calendar', { waitUntil: 'load', timeout: 30000 });
      await settle(page, { extra: 400 });
      for (const mode of ['week', 'agenda']) {
        const before = errs.length;
        await page.locator(`#cal-mode-${mode}`).click({ timeout: 5000 });
        await settle(page, { extra: 500 });
        const file = path.join(out, `student-calendar-${mode}.${vp.name}.${theme}.png`);
        await mkdir(path.dirname(file), { recursive: true });
        await page.screenshot({ path: file });
        const newErrs = errs.slice(before);
        if (newErrs.length) errors.push(`${mode} ${vp.name} ${theme}: ${newErrs.join(' | ')}`);
        console.log(`✓ calendar-${mode} ${vp.name} ${theme} (console-clean: ${newErrs.length === 0})`);
      }
      await context.close();
    }
  }
} finally {
  await browser.close();
}
console.log(errors.length ? `ERRORS:\n${errors.join('\n')}` : 'all clean');
