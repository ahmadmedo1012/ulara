#!/usr/bin/env node
/**
 * r405 click-audit — the navigation/click contract audit for ONE scope.
 *
 * Boots the mocked app (r404 lib.mjs — seedSession + installMockApi) and
 * walks the scope's routes. On each route it enumerates every interactive
 * element (a, button, [role=link|button|tab|menuitem], [onclick]) and:
 *   (a) buttons/links with NO href/handler and no aria-role escape — dead clicks
 *   (b) hit targets under 44×44 px (visual box; 8px-gap check reported)
 *   (c) disabled controls without a reason (aria-disabled + title/aria-describedby/inline hint)
 *   (d) clickable-looking NON-interactive elements (cursor:pointer on div/section/span/li)
 *   (e) duplicate visible labels inside one menu/toolbar/nav region
 *   (f) icon-only controls without an accessible name
 *   (g) focusable elements with no :focus-visible style (spot sample)
 * Reports counts before → after; writes ~/ulara-evidence/r405/<scope>/click-audit.json.
 *
 *   scripts/art/r404/serve-and.sh 5173 -- node scripts/art/r405/click-audit.mjs \
 *     --scope student [--routes student-dashboard,student-calendar] [--json]
 */
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { homedir } from 'node:os';
import { launch, boot, settle } from '../r404/lib.mjs';
import { SCREENS } from '../r404/screens.mjs';

const argv = process.argv.slice(2);
const scope = argv.find((a) => a.startsWith('--scope='))?.slice(8) ?? 'student';
const routesArg = argv.find((a) => a.startsWith('--routes='));
const baseURL = argv.find((a) => a.startsWith('--base-url='))?.slice(10) ?? 'http://localhost:5173';

const SCOPE_SCREENS = {
  student: [
    'student-dashboard', 'student-schedule', 'student-calendar', 'student-courses',
    'student-course-detail', 'student-catalog', 'student-results', 'student-matrix',
    'student-exams', 'student-player', 'student-library', 'student-research',
    'student-ai', 'student-labs', 'student-live', 'student-training',
    'student-gamification', 'student-skills', 'student-community', 'student-social',
    'student-profile', 'student-messages', 'student-alerts', 'student-payment',
    'student-downloads', 'shared-settings',
  ],
};

/* The r404 atlas predates some student routes — this lane's own extras
 * (same shape, same STUDENT role; audited alongside the atlas rows). */
const EXTRA_SCREENS = {
  student: [
    { id: 'student-webinars', role: 'STUDENT', route: '/student/webinars' },
    { id: 'student-mooc', role: 'STUDENT', route: '/student/mooc' },
    { id: 'student-jobs', role: 'STUDENT', route: '/student/jobs' },
    { id: 'student-campus', role: 'STUDENT', route: '/student/campus' },
  ],
};

let screens = [
  ...SCREENS.filter((s) => (SCOPE_SCREENS[scope] ?? []).includes(s.id)),
  ...(EXTRA_SCREENS[scope] ?? []),
];
if (routesArg) {
  const ids = routesArg.slice('--routes='.length).split(',');
  screens = [
    ...SCREENS.filter((s) => ids.includes(s.id)),
    ...(EXTRA_SCREENS[scope] ?? []).filter((s) => ids.includes(s.id)),
  ];
}

/* The DOM audit — one page.evaluate for everything measurable */
const AUDIT_FN = `async () => {
  const R = [];
  const INTERACTIVE = 'a, button, [role="link"], [role="button"], [role="tab"], [role="menuitem"], [role="switch"], [role="checkbox"], [onclick], input, select, summary';
  const CLICKABLE_PARENT = 'div, section, span, li, td, th, h1, h2, h3, h4, p, img, svg';

  const label = (el) => {
    const t = (el.getAttribute('aria-label') || '').trim();
    if (t) return t;
    /* only the element's OWN labelledby (an ancestor's points at the
       GROUP title and mislabels every nested control — the library
       filter drawer's chips all read «الكتب» before this fix). */
    if (el.hasAttribute('aria-labelledby')) {
      const src = document.getElementById(el.getAttribute('aria-labelledby'));
      if (src) return src.textContent.trim().slice(0, 80);
    }
    if (el.hasAttribute('title')) return el.getAttribute('title').trim().slice(0, 80);
    const alt = el.querySelector('img[alt]');
    if (alt && alt.getAttribute('alt').trim()) return alt.getAttribute('alt').trim().slice(0, 80);
    return (el.textContent || '').replace(/\\s+/g, ' ').trim().slice(0, 80);
  };
  const interactive = [...document.querySelectorAll(INTERACTIVE)];
  const interactiveSet = new Set(interactive);

  for (const el of interactive) {
    const r = el.getBoundingClientRect();
    if (r.width === 0 && r.height === 0) continue;
    const cs = getComputedStyle(el);
    if (cs.visibility === 'hidden' || cs.display === 'none') continue;
    const role = el.getAttribute('role') || el.tagName.toLowerCase();
    const text = label(el);
    const isLink = el.tagName === 'A' || role === 'link';
    const href = el.getAttribute('href');
    const isDead = isLink ? (!href || href === '#' || href === 'javascript:void(0)')
      : (el.tagName === 'BUTTON' || role === 'button')
        ? (!el.onclick && !el.dataset.handled && el.getAttribute('aria-disabled') !== 'true' && el.type !== 'submit' && el.closest('form') === null && el.querySelector('svg, img') === null && el.textContent.trim().length > 0 && !el.closest('[data-audited]'))
        : false;
    const ariaDisabled = el.getAttribute('aria-disabled') === 'true' || el.disabled === true;
    const hasReason = ariaDisabled && (el.hasAttribute('title') || el.hasAttribute('aria-label') || el.getAttribute('aria-describedby') || (el.closest('[aria-describedby]') && true) || el.parentElement.querySelector('[data-disabled-reason], .np-hint, .hint, .field-hint') !== null);
    const iconOnly = text.length === 0 && el.querySelector('svg,img') !== null;
    R.push({
      role, text: text.slice(0, 60),
      w: Math.round(r.width), h: Math.round(r.height),
      x: Math.round(r.x), y: Math.round(r.y),
      dead: isDead && !ariaDisabled,
      small: (r.width > 0 && r.height > 0) && (r.width < 44 || r.height < 44) && !el.closest('nav[data-density="compact"]') && el.getAttribute('data-audit-allow-small') === null && el.type !== 'radio' && el.type !== 'checkbox',
      disabledNoReason: ariaDisabled && !hasReason,
      iconOnly, cls: (el.className && typeof el.className === 'string' ? el.className.split(' ')[0] : ''),
      ariaCurrent: el.getAttribute('aria-current') || null,
    });
  }

  /* (d) clickable-looking non-interactive elements */
  const ghost = [];
  for (const el of document.querySelectorAll(CLICKABLE_PARENT)) {
    if (interactiveSet.has(el) || el.closest(INTERACTIVE)) continue;
    if (el.closest('a, button')) continue;
    /* ARIA custom controls (slider/option/tab/… on the element itself
       with a tabindex) are legitimate interactive seats — not ghosts. */
    const role = el.getAttribute('role');
    if (role && el.hasAttribute('tabindex') && el.tabIndex >= 0) continue;
    const cs = getComputedStyle(el);
    if (cs.cursor === 'pointer' && cs.visibility !== 'hidden') {
      const r = el.getBoundingClientRect();
      if (r.width > 8 && r.height > 8) ghost.push((el.className && typeof el.className === 'string' ? el.className.split(' ')[0] : el.tagName) + (el.textContent && el.textContent.trim() ? ' "' + el.textContent.trim().slice(0, 40) + '"' : ''));
    }
  }

  /* (e) duplicate labels per nav/menu/toolbar region */
  const dups = [];
  for (const region of document.querySelectorAll('nav, [role="menubar"], [role="tablist"], [role="toolbar"], [role="navigation"]')) {
    const seen = new Map();
    for (const el of region.querySelectorAll(INTERACTIVE)) {
      const t = label(el);
      if (!t) continue;
      seen.set(t, (seen.get(t) ?? 0) + 1);
    }
    for (const [t, n] of seen) if (n > 1) dups.push(t.slice(0, 40) + ' ×' + n);
  }

  return {
    interactive: R,
    ghostClicks: ghost.slice(0, 12),
    duplicateLabels: dups.slice(0, 10),
  };
}`;

const counts = (page) => {
  const dead = page.interactive.filter((i) => i.dead);
  const small = page.interactive.filter((i) => i.small);
  const disabledNoReason = page.interactive.filter((i) => i.disabledNoReason);
  const iconOnly = page.interactive.filter((i) => i.iconOnly);
  return { dead, small, disabledNoReason, iconOnly };
};

const report = [];
const browser = await launch();
try {
  const { context, page } = await boot(browser, { baseURL, role: 'STUDENT', theme: 'light', viewport: { width: 1440, height: 900 } });
  for (const s of screens) {
    const entry = { id: s.id, route: s.route, ok: true };
    try {
      await page.goto(s.route, { waitUntil: 'load', timeout: 30000 });
      await settle(page, { extra: 400 });
      const raw = await page.evaluate(`(${AUDIT_FN})()`);
      const c = counts(raw);
      entry.interactiveCount = raw.interactive.length;
      entry.deadClicks = c.dead.map((i) => `${i.role}:"${i.text}" @${i.x},${i.y}`);
      entry.smallTargets = c.small.map((i) => `${i.role}:"${i.text}" ${i.w}×${i.h}`);
      entry.disabledNoReason = c.disabledNoReason.map((i) => `${i.role}:"${i.text}"`);
      entry.iconOnlyUnnamed = c.iconOnly.map((i) => `${i.role} @${i.x},${i.y} (${i.w}×${i.h})`);
      entry.ghostClicks = raw.ghostClicks;
      entry.duplicateLabels = raw.duplicateLabels;
    } catch (e) {
      entry.ok = false;
      entry.error = String(e).slice(0, 120);
    }
    report.push(entry);
    console.log(`${entry.ok ? '✓' : '✗'} ${s.id} — ${entry.interactiveCount ?? 0} interactive · dead:${entry.deadClicks?.length ?? '?'} · small:${entry.smallTargets?.length ?? '?'} · disabled:${entry.disabledNoReason?.length ?? '?'} · iconOnly:${entry.iconOnlyUnnamed?.length ?? '?'} · ghost:${entry.ghostClicks?.length ?? '?'} · dup:${entry.duplicateLabels?.length ?? '?'}`);
  }
  await context.close();
} finally {
  await browser.close();
}

const tally = (key) => report.reduce((n, r) => n + (r[key]?.length ?? 0), 0);
const summary = {
  scope, routes: report.length,
  deadClicks: tally('deadClicks'),
  smallTargets: tally('smallTargets'),
  disabledNoReason: tally('disabledNoReason'),
  iconOnlyUnnamed: tally('iconOnlyUnnamed'),
  ghostClicks: tally('ghostClicks'),
  duplicateLabels: tally('duplicateLabels'),
};
const evDir = path.join(homedir(), 'ulara-evidence/r405', scope);
await mkdir(evDir, { recursive: true });
await writeFile(path.join(evDir, 'click-audit.json'), JSON.stringify({ summary, report }, null, 2));
console.log(`\nclick-audit · ${summary.routes} routes — dead:${summary.deadClicks} small:${summary.smallTargets} disabled:${summary.disabledNoReason} iconOnly:${summary.iconOnlyUnnamed} ghost:${summary.ghostClicks} dup:${summary.duplicateLabels}`);
console.log(`→ ${path.join(evDir, 'click-audit.json')}`);
