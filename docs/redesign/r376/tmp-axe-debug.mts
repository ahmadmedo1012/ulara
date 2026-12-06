/* tmp debug probe — reproduce sweep axe color-contrast P1s with selectors */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { chromium } from 'playwright';
import { installMockApi, seedSession } from '../../../frontend/tests/e2e/fixtures/mock-transport.ts';
import { ROLE_USERS } from '../../../frontend/tests/e2e/fixtures/api-fixtures.ts';

const here = resolve(import.meta.dirname);
const INIT_SRC = readFileSync(resolve(here, 'init-page.js'), 'utf8');
const AXE_SRC = readFileSync(
  resolve(import.meta.dirname, '../../../node_modules/axe-core/axe.min.js'),
  'utf8',
);
const base = process.env.SWEEP_BASE_URL ?? 'http://127.0.0.1:5173';

const cases: Array<[string, keyof typeof ROLE_USERS | 'guest', number]> = [
  ['/', 'guest', 390],
  ['/', 'guest', 768],
  ['/student/calendar', 'STUDENT', 320],
  ['/student/calendar', 'STUDENT', 768],
  ['/teacher/grades', 'TEACHER', 390],
  ['/teacher/students', 'TEACHER', 390],
  ['/student/courses/offr_e2e_algorithms', 'STUDENT', 320],
];

const browser = await chromium.launch();
for (const [route, role, width] of cases) {
  const dark = true;
  const ctx = await browser.newContext({
    viewport: { width, height: 900 },
    locale: 'ar-LY',
    colorScheme: dark ? 'dark' : 'light',
  });
  const user = role === 'guest' ? null : ROLE_USERS[role];
  const selectedInstitution = role === 'ADMIN';
  await installMockApi(ctx, { sessionUser: user as never, selectedInstitution });
  await seedSession(ctx, user as never, { theme: 'dark', selectedInstitution });
  await ctx.addInitScript({ content: INIT_SRC });
  const page = await ctx.newPage();
  await page.goto(base + route, { waitUntil: 'networkidle' });
  await page.waitForTimeout(600);
  await page.evaluate(AXE_SRC);
  const res = await page.evaluate(
    async () => await (window as never as { axe: { run: Function } }).axe.run(document, {
      runOnly: ['color-contrast'],
    }),
  ) as { violations: Array<{ id: string; nodes: Array<{ target: string[]; failureSummary?: string }> }> };
  console.log(`=== ${route} @${width} ${role} dark → ${res.violations.length} violation types`);
  for (const v of res.violations)
    for (const n of v.nodes)
      console.log('   ', JSON.stringify(n.target[0]), '|', (n.failureSummary || '').split('\n').slice(-1)[0].trim().slice(0, 160));
  await ctx.close();
}
await browser.close();
