/**
 * D09 (r379) — full target-44 inventory: every interactive element
 * the r376 probe would flag as small44 (or small24), with its
 * selector-ish identity, across a route set. The sweep slices to 3
 * findings per cell; this script does not — it exists so the
 * pattern-level fix can be sized (which CLASS dominates) instead of
 * guessed.
 *
 * Usage: tsx docs/redesign/r379/evidence/d09-inventory.mts [out.json]
 * Needs vite preview on :4173 (production build).
 */
import { chromium } from 'playwright';
import { installMockApi, seedSession } from '../../../../frontend/tests/e2e/fixtures/mock-transport.ts';
import { ROLE_USERS } from '../../../../frontend/tests/e2e/fixtures/api-fixtures.ts';

const base = 'http://127.0.0.1:4173';
const outPath = process.argv[2] ?? 'docs/redesign/r379/evidence/d09-inventory.json';
const full = process.argv.includes('--full');

/* The route universe is derived from App.tsx exactly like
 * sweep.impl.mts (never guessed) when --full is passed; otherwise a
 * 20-route focus set (register's worst + one per role + D06–D12). */
import { readFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), '../../../..');
const rolesSrc = readFileSync(resolve(repoRoot, 'frontend/src/lib/routes.ts'), 'utf8');
const ROUTE_CONST: Record<string, string> = {};
for (const m of rolesSrc.matchAll(/^\s{2}(\w+):\s*'([^']+)',/gm)) {
  if (m[1] && m[2]) ROUTE_CONST[m[1]] = m[2];
}
const SHARED_AUTHED = new Set(['/achievements', '/community', '/training', '/document', '/settings']);
function roleFor(path: string): 'guest' | keyof typeof ROLE_USERS {
  if (path.startsWith('/student')) return 'STUDENT';
  if (path.startsWith('/teacher')) return 'TEACHER';
  if (path.startsWith('/admin')) return 'ADMIN';
  if (path.startsWith('/institution')) return 'ADMIN';
  if (path.startsWith('/quality')) return 'QUALITY';
  if (path.startsWith('/owner')) return 'OWNER';
  if (SHARED_AUTHED.has(path) || path.startsWith('/training/')) return 'STUDENT';
  return 'guest';
}
const PARAMS: Record<string, string> = {
  offeringId: '1', lectureId: '1', lessonId: '1', id: '1',
  templateId: '1', meetingId: '1', slug: 'intro', filename: 'sample.pdf',
};
/* D08 fix: institution detail ids resolve to fixture ids. */
const INST_IDS: Record<string, string> = {
  people: 'person_1', appointments: 'appt_1', councils: 'council_1',
  programs: 'prog_1', facilities: 'fac_1', research: 'res_proj_1',
};
function resolvePath(path: string): string {
  const segs = path.split('/');
  return segs.map((seg, i) => {
    if (!seg.startsWith(':')) return seg;
    if (path.startsWith('/institution/')) {
      const prev = segs[i - 1] ?? '';
      if (prev === 'meetings') return 'meeting_1';
      if (INST_IDS[prev]) return INST_IDS[prev]!;
    }
    return PARAMS[seg.slice(1)] ?? '1';
  }).join('/');
}
function universe(): [string, 'guest' | keyof typeof ROLE_USERS][] {
  const appSrc = readFileSync(resolve(repoRoot, 'frontend/src/App.tsx'), 'utf8').split('\n');
  const seen = new Set<string>();
  const out: [string, 'guest' | keyof typeof ROLE_USERS][] = [];
  for (let i = 0; i < appSrc.length; i += 1) {
    const line = appSrc[i] ?? '';
    const m = line.match(/path=(?:"([^"]+)"|\{ROUTES\.(\w+)\})/);
    if (!m) continue;
    const p = m[1] ?? ROUTE_CONST[m[2] ?? ''];
    if (!p || p.includes('*')) continue;
    const window = appSrc.slice(i, i + 3).join(' ');
    if (/<Navigate/.test(window)) continue;
    const rp = resolvePath(p);
    if (seen.has(rp)) continue;
    seen.add(rp);
    out.push([rp, roleFor(rp)]);
  }
  out.sort((a, b) => a[0].localeCompare(b[0]));
  return out;
}
const FOCUS: [string, 'guest' | keyof typeof ROLE_USERS][] = [
  ['/__design', 'guest'], ['/colleges/leaderboard', 'guest'],
  ['/admin/students', 'ADMIN'], ['/quality/curriculum', 'QUALITY'],
  ['/quality/alerts', 'QUALITY'], ['/owner/users', 'OWNER'],
  ['/owner/activity', 'OWNER'], ['/teacher/intelligence', 'TEACHER'],
  ['/', 'guest'], ['/student/dashboard', 'STUDENT'],
  ['/teacher/dashboard', 'TEACHER'], ['/admin/dashboard', 'ADMIN'],
  ['/quality/dashboard', 'QUALITY'], ['/owner/dashboard', 'OWNER'],
  ['/achievements', 'STUDENT'], ['/student/online-exams/1', 'STUDENT'],
  ['/teacher/schedule', 'TEACHER'], ['/institution/access', 'ADMIN'],
  ['/institution/people/person_1', 'ADMIN'], ['/training/intro/lesson/1', 'STUDENT'],
];
const routeArg = process.argv.find((a) => a.startsWith('--route='))?.slice(8);
const ROUTES = routeArg
  ? routeArg.split(',').map((s) => {
      const [path, role] = s.split(':') as [string, 'guest' | keyof typeof ROLE_USERS];
      return [path, role] as [string, 'guest' | keyof typeof ROLE_USERS];
    })
  : full ? universe() : FOCUS;

const SCROLL_JS = `(function () {
  const step = Math.max(300, Math.round(window.innerHeight / 2));
  for (let y = 0; y < document.documentElement.scrollHeight; y += step) {
    window.scrollTo(0, y);
  }
  window.scrollTo(0, document.documentElement.scrollHeight);
  return true;
})()`;

const SMALL_JS = `(function () {
  const controls = Array.from(document.querySelectorAll('a, button, [role="button"]'));
  const out = [];
  for (const ctl of controls) {
    ctl.scrollIntoView({ block: 'center' });
    const r = ctl.getBoundingClientRect();
    if (r.width === 0 || r.height === 0) continue;
    const cs = getComputedStyle(ctl);
    if (cs.visibility === 'hidden' || cs.display === 'none') continue;
    if (ctl.closest('p, li, .visually-hidden, [aria-hidden="true"]')) continue;
    const label = (ctl.getAttribute('aria-label') || ctl.textContent || '').trim();
    if (!label && !ctl.querySelector('svg,img')) continue;
    if (!label && !ctl.querySelector('svg,img')) continue;
    const inline = cs.display === 'inline' && ctl.closest('p, li, td');
    if (inline) continue;
    const hBad = r.height < 44;
    const wBad = r.width < 44 && !label;
    const small24 = r.height < 24 || r.width < 24;
    if (!hBad && !wBad) continue;
    const cls = String(ctl.className || '').trim().replace(/\\s+/g, '.');
    out.push({
      tag: ctl.tagName.toLowerCase(),
      cls: cls.slice(0, 90),
      text: (label || ctl.tagName).replace(/\\s+/g, ' ').slice(0, 24),
      w: Math.round(r.width), h: Math.round(r.height),
      small24,
      cs: { display: cs.display, fontSize: cs.fontSize, padding: cs.padding },
    });
  }
  return out;
})()`;

const browser = await chromium.launch({ channel: 'chrome' });
const all: unknown[] = [];
const widths = [390, 1440];
for (const [route, role] of ROUTES) {
  for (const width of widths) {
    const ctx = await browser.newContext({ viewport: { width, height: 844 }, locale: 'ar-LY' });
    const user = role === 'guest' ? null : ROLE_USERS[role];
    const selectedInstitution = role === 'ADMIN';
    await installMockApi(ctx, { sessionUser: user as never, selectedInstitution });
    await seedSession(ctx, user as never, { theme: 'light', selectedInstitution });
    const page = await ctx.newPage();
    await page.goto(`${base}${route}`, { waitUntil: 'networkidle', timeout: 30_000 });
    await page.waitForTimeout(1500); /* D09: entrance animations (scale ~0.84 mid-flight) otherwise fake a sub-44 box */
    await page.evaluate(SCROLL_JS);
    await page.waitForTimeout(250); /* let scrolled-into-view content paint */
    const items = (await page.evaluate(SMALL_JS)) as unknown[];
    all.push({ route, role, width, count: (items as unknown[]).length, items });
    console.log(`${role}/${route} @${width}: ${(items as unknown[]).length} sub-44`);
    await ctx.close();
  }
}
await browser.close();
const fs = await import('node:fs');
fs.writeFileSync(outPath, JSON.stringify(all, null, 1));
console.log('wrote', outPath);
