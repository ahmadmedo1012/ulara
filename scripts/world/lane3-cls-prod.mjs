/** lane3-cls.mjs — attribute the dashboard's layout shifts to their
 *  source nodes (PerformanceObserver layout-shift entries carry
 *  sources with node references). */
import { chromium } from '@playwright/test';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { tsImport } from 'tsx/esm/api';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(HERE, '../..');
const mod = await tsImport(new URL(`file://${resolve(ROOT, 'frontend/tests/e2e/fixtures/mock-transport.ts')}`).href, import.meta.url);
const { installMockApi, seedSession } = mod;
const STUDENT = { id: 'usr_e2e_student', email: 'student@zu.edu.ly', firstName: 'أحمد', lastName: 'المبروك', role: 'STUDENT', avatarColor: '#2563eb', avatarInitials: 'أم', scopeFacultyId: null };

const browser = await chromium.launch();
for (const vp of [{ width: 390, height: 844 }, { width: 1440, height: 900 }]) {
  const ctx = await browser.newContext({ viewport: vp, locale: 'ar-LY', timezoneId: 'UTC', reducedMotion: 'reduce' });
  await ctx.addInitScript(() => { try { sessionStorage.setItem('ulara-intro-skip', '1'); } catch {} });
  await seedSession(ctx, STUDENT, { theme: 'light' });
  await installMockApi(ctx, { sessionUser: STUDENT });
  const page = await ctx.newPage();
  await page.goto('http://localhost:4173/student/dashboard', { waitUntil: 'load', timeout: 25000 });
  const shifts = await page.evaluate(() => new Promise((res) => {
    const events = [];
    try {
      new PerformanceObserver((list) => {
        for (const e of list.getEntries()) {
          if (e.hadRecentInput) continue;
          events.push({
            value: +e.value.toFixed(4),
            time: Math.round(e.startTime),
            sources: (e.sources || []).slice(0, 3).map((s) => {
              const n = s.node;
              if (!n) return 'viewport';
              if (n.nodeType === 1) return `${n.tagName.toLowerCase()}.${String(n.className).split(' ').slice(0, 2).join('.')}`;
              return 'text:' + String(n.textContent || '').slice(0, 20);
            }),
          });
        }
      }).observe({ type: 'layout-shift', buffered: true });
    } catch {}
    setTimeout(() => res(events), 3000);
  }));
  const total = shifts.reduce((a, b) => a + b.value, 0);
  console.log(`\n=== ${vp.width}px total CLS ${total.toFixed(4)} (${shifts.length} shifts) ===`);
  for (const s of shifts.filter((x) => x.value > 0.01).slice(0, 10)) {
    console.log(`  +${s.value} @${s.time}ms :: ${s.sources.join(' | ')}`);
  }
  await ctx.close();
}
await browser.close();
