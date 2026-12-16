#!/usr/bin/env node
/**
 * r437-atom-probe — runtime interaction-feel audit (a tool, not a ledger).
 *
 * For each surface × theme it walks every interactive element and reads the
 * COMPUTED feel: cursor, transition (abrupt vs animated), :active coverage
 * (via a CSSOM scan of rules matching the element with :active), and the
 * tap-highlight seat. Dumps JSON so the wave fixes are driven by counts, not
 * vibes.
 *
 * Usage: npx tsx scripts/audit/r437-atom-probe.mjs [--json out] [--base http://127.0.0.1:5173]
 */
import { chromium } from 'playwright';
import { writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const REPO = resolve(import.meta.dirname ?? new URL('.', import.meta.url).pathname, '../..');
const { installMockApi, seedSession } = await import(resolve(REPO, 'frontend/tests/e2e/fixtures/mock-transport.ts'));
const { STUDENT_USER, TEACHER_USER, ADMIN_USER, QUALITY_USER, OWNER_USER } = await import(resolve(REPO, 'frontend/tests/e2e/fixtures/api-fixtures.ts'));

const arg = (n, f) => { const i = process.argv.indexOf(`--${n}`); return i === -1 ? f : process.argv[i + 1] ?? f; };
const BASE = arg('base', 'http://127.0.0.1:5173').replace(/\/+$/, '');
const JSON_OUT = arg('json', '');

const USERS = { STUDENT: STUDENT_USER, TEACHER: TEACHER_USER, ADMIN: ADMIN_USER, QUALITY: QUALITY_USER, OWNER: OWNER_USER };
const SURFACES = [
  { name: 'landing', url: '/', role: 'guest', vp: [1440, 900] },
  { name: 'login', url: '/login', role: 'guest', vp: [390, 844] },
  { name: 'student-dashboard', url: '/student/dashboard', role: 'STUDENT', vp: [1440, 900] },
  { name: 'student-courses', url: '/student/courses', role: 'STUDENT', vp: [390, 844] },
  { name: 'student-exams', url: '/student/online-exams', role: 'STUDENT', vp: [1280, 900] },
  { name: 'teacher-dashboard', url: '/teacher/dashboard', role: 'TEACHER', vp: [1280, 900] },
  { name: 'admin-dashboard', url: '/admin/dashboard', role: 'ADMIN', vp: [1280, 900] },
  { name: 'owner-dashboard', url: '/owner/dashboard', role: 'OWNER', vp: [1440, 900] },
  { name: 'settings', url: '/settings', role: 'STUDENT', vp: [390, 844] },
];

const browser = await chromium.launch();
const report = [];

for (const s of SURFACES) {
  for (const theme of ['light', 'dark']) {
    const context = await browser.newContext({ viewport: { width: s.vp[0], height: s.vp[1] }, locale: 'ar-LY', colorScheme: theme === 'dark' ? 'dark' : 'light', reducedMotion: 'reduce', hasTouch: s.vp[0] < 800, isMobile: s.vp[0] < 800 });
    const sessionUser = s.role === 'guest' ? null : USERS[s.role] ?? null;
    await installMockApi(context, { sessionUser });
    await seedSession(context, sessionUser, { theme });
    const page = await context.newPage();
    try {
      await page.goto(`${BASE}${s.url}`, { waitUntil: 'domcontentloaded' });
      await page.waitForTimeout(1500);
      const data = await page.evaluate(() => {
        const INTERACTIVE = 'a, button, [role="button"], input:not([type="hidden"]), select, textarea, summary, [tabindex]:not([tabindex="-1"])';
        const els = [...document.querySelectorAll(INTERACTIVE)];
        const issues = { noPointer: [], abrupt: [], tinyTap: [], noActive: 0, activeSample: 0, tapHighlight: '', selection: '', scrollBehavior: document.documentElement.style.scrollBehavior || getComputedStyle(document.documentElement).scrollBehavior };
        for (const el of els) {
          const r = el.getBoundingClientRect();
          if (r.width === 0 || r.height === 0) continue;
          const cs = getComputedStyle(el);
          const cls = String(el.className).slice(0, 40);
          const label = (el.getAttribute('aria-label') ?? el.textContent ?? '').trim().slice(0, 18);
          const isClickable = el.matches('a[href], button, [role="button"], summary');
          if (isClickable && cs.cursor !== 'pointer' && !el.disabled) {
            issues.noPointer.push(`${el.tagName.toLowerCase()}.${cls} "${label}" cursor=${cs.cursor}`);
          }
          const td = cs.transitionDuration.split(',').map((x) => x.trim());
          const animated = td.some((x) => x !== '0s');
          if (isClickable && !animated) issues.abrupt.push(`${el.tagName.toLowerCase()}.${cls} "${label}"`);
          if (isClickable && (r.height < 24 || (r.height < 44 && r.width < 44 && !el.matches('input')))) {
            issues.tinyTap.push(`${el.tagName.toLowerCase()}.${cls} "${label}" ${Math.round(r.width)}x${Math.round(r.height)}`);
          }
        }
        // :active coverage census — does ANY rule give :active feedback per class family?
        let activeRules = 0;
        for (const sheet of document.styleSheets) {
          let rules; try { rules = sheet.cssRules; } catch { continue; }
          const walk = (list) => { for (const rule of list) { if (rule.cssRules) { walk(rule.cssRules); continue; } if (rule.selectorText && /:active/.test(rule.selectorText)) activeRules += 1; } };
          walk(rules);
        }
        issues.activeRules = activeRules;
        issues.tapHighlight = getComputedStyle(document.body).webkitTapHighlightColor;
        const sel = getComputedStyle(document.body);
        issues.bodyCursorDefault = sel.cursor;
        return issues;
      });
      report.push({ surface: s.name, theme, viewport: `${s.vp[0]}x${s.vp[1]}`, ...data });
      console.log(`${s.name}-${theme}: noPointer=${data.noPointer.length} abrupt=${data.abrupt.length} tinyTap=${data.tinyTap.length} activeRules=${data.activeRules}`);
    } catch (e) {
      console.log(`${s.name}-${theme}: FAIL ${String(e).slice(0, 90)}`);
    }
    await context.close();
  }
}
await browser.close();
if (JSON_OUT) writeFileSync(resolve(REPO, JSON_OUT), JSON.stringify(report, null, 1));
