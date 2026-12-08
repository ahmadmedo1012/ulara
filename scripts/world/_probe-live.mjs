import { chromium } from '@playwright/test';
import { tsImport } from 'tsx/esm/api';
const ROOT = '/home/z/my-project/ulara';
const mod = await tsImport(new URL(`file://${ROOT}/frontend/tests/e2e/fixtures/mock-transport.ts`).href, import.meta.url);
const { installMockApi, seedSession } = mod;
const STUDENT_USER = { id: 'usr_e2e_student', email: 'student@zu.edu.ly', firstName: 'أحمد', lastName: 'المبروك', role: 'STUDENT', avatarColor: '#2563eb', avatarInitials: 'أم', scopeFacultyId: null };
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, locale: 'ar-LY', timezoneId: 'UTC' });
await ctx.addInitScript(() => { sessionStorage.setItem('ulara-intro-skip', '1'); });
await seedSession(ctx, STUDENT_USER, { theme: 'dark' });
await installMockApi(ctx, { sessionUser: STUDENT_USER });
const page = await ctx.newPage();
await page.goto('http://localhost:3000/student/dashboard', { waitUntil: 'networkidle' });
await page.waitForTimeout(1200);

const probe = await page.evaluate(() => {
  const out = {};
  for (const sel of ['.dash-resume-lecture', '.dash-resume-segcount', '.dash-resume-side-note', '.ind-microlabel', '.dash-resume-course-name']) {
    const el = document.querySelector(sel);
    if (!el) { out[sel] = 'MISSING'; continue; }
    const cs = getComputedStyle(el);
    out[sel] = { color: cs.color, bg: cs.backgroundColor, parentBg: getComputedStyle(el.parentElement).backgroundColor, fontFamily: cs.fontFamily.slice(0, 60) };
  }
  const band = document.querySelector('.r305s-band--deep');
  out.bandBg = band ? getComputedStyle(band).backgroundColor : 'MISSING';
  return out;
});
console.log('META:', JSON.stringify(probe, null, 1));
const FILM_CSS = `
  :root[data-theme='dark'] {
    --ula-shell-atmo-dark:
      radial-gradient(52vw 44vh at 86% -6%, color-mix(in oklch, var(--w-amber) 9%, transparent), transparent 72%),
      radial-gradient(44vw 36vh at 8% 104%, color-mix(in oklch, var(--w-royal) 11%, transparent), transparent 70%);
  }
  :root[data-theme='dark'] {
    --ula-grain-image-dark:
      url('data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20width%3D%22256%22%20height%3D%22256%22%3E%3Cfilter%20id%3D%22f%22%20x%3D%220%22%20y%3D%220%22%20width%3D%22256%22%20height%3D%22256%22%20filterUnits%3D%22userSpaceOnUse%22%3E%3CfeTurbulence%20type%3D%22fractalNoise%22%20baseFrequency%3D%220.4%22%20numOctaves%3D%221%22%20seed%3D%2211%22%20stitchTiles%3D%22stitch%22%2F%3E%3CfeColorMatrix%20type%3D%22matrix%22%20values%3D%220.0140%200%200%200%200.0080%200%200.0140%200%200%200.0080%200%200%200.0200%200%200.0160%200%200%200%200%200.9%22%2F%3E%3C%2Ffilter%3E%3Crect%20width%3D%22256%22%20height%3D%22256%22%20filter%3D%22url(%23f)%22%2F%3E%3C%2Fsvg%3E'),
      url('data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20width%3D%2224%22%20height%3D%2224%22%20viewBox%3D%220%200%2024%2024%22%3E%3Crect%20x%3D%2212%22%20y%3D%2212%22%20width%3D%221%22%20height%3D%221%22%20fill%3D%22%23C9C4E4%22%20fill-opacity%3D%220.28%22%2F%3E%3C%2Fsvg%3E');
  }
  :root[data-theme='dark'] .sheet-grain { opacity: 0.5; }
`;
await page.evaluate((css) => {
  const el = document.createElement('style');
  el.dataset.probe = '1';
  el.textContent = css;
  document.head.appendChild(el);
}, FILM_CSS);
await page.waitForTimeout(400);
await page.screenshot({ path: '/tmp/shots/_live-dark-fix.png' });
console.log('captured');
await browser.close();
