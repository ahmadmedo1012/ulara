#!/usr/bin/env node
/**
 * r450 system-probe — the system layer MEASURED, not eyeballed.
 *
 * Surfaces: boot splash · phone drawer · full-screen menu · modal · toast ·
 * empty state · skeleton family. Widths 390 + 1440, light + dark, on the
 * served app with the hermetic mock transport (same harness as layout-probe).
 *
 * Per surface it records the computed motion ladder (animation/transition
 * name · duration · delay · easing · properties), stacking rung, surface
 * colour, tap-target sizes, overflow, and CLS across load — plus, for every
 * overlay, the EXIT evidence: after the close trigger, is the layer still in
 * the DOM with an exit animation playing, or does it vanish in one frame?
 *
 * Report-only: exit 0 always. Prints the ranked findings, writes
 * .work/r450-system-probe.json and screenshots into .work/r450/.
 *
 * Usage: npx tsx scripts/audit/r450-system-probe.mjs [--base URL]
 */
import { chromium } from 'playwright';
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const REPO = resolve(import.meta.dirname, '../..');
const { installMockApi, seedSession } = await import(
  resolve(REPO, 'frontend/tests/e2e/fixtures/mock-transport.ts')
);
const { STUDENT_USER, OWNER_USER } = await import(
  resolve(REPO, 'frontend/tests/e2e/fixtures/api-fixtures.ts')
);

const arg = (n, f) => { const i = process.argv.indexOf(`--${n}`); return i === -1 ? f : process.argv[i + 1] ?? f; };
const BASE = arg('base', 'http://127.0.0.1:4173').replace(/\/+$/, '');
const OUT = resolve(REPO, '.work/r450-system-probe.json');
const SHOTS = resolve(REPO, '.work/r450');
mkdirSync(SHOTS, { recursive: true });

/** Computed motion + stacking of one selector, inside the page. */
const motionOf = (page, sel) => page.evaluate((s) => {
  const el = document.querySelector(s);
  if (!el) return null;
  const cs = getComputedStyle(el);
  const r = el.getBoundingClientRect();
  return {
    selector: s,
    animationName: cs.animationName,
    animationDuration: cs.animationDuration,
    animationDelay: cs.animationDelay,
    animationTimingFunction: cs.animationTimingFunction,
    transitionProperty: cs.transitionProperty,
    transitionDuration: cs.transitionDuration,
    backgroundColor: cs.backgroundColor,
    zIndex: cs.zIndex,
    borderRadius: cs.borderRadius,
    width: Math.round(r.width),
    height: Math.round(r.height),
  };
}, sel);

const exists = (page, sel) => page.evaluate((s) => !!document.querySelector(s), sel);

const smallTargets = (page) => page.evaluate(() => {
  let n = 0;
  for (const el of document.querySelectorAll('a, button, [role="button"]')) {
    const r = el.getBoundingClientRect();
    if (r.width === 0 || r.height === 0) continue;
    if (r.width < 44 || r.height < 44) n += 1;
  }
  return n;
});

const overflowX = (page) => page.evaluate(() => {
  const d = document.documentElement;
  return Math.max(0, d.scrollWidth - d.clientWidth);
});

async function shoot(page, name) {
  const p = resolve(SHOTS, `${name}.png`);
  await page.screenshot({ path: p });
  return p;
}

const browser = await chromium.launch();
const report = [];

async function runSurface(name, { url, user, width, height, mobile, theme, steps }) {
  const context = await browser.newContext({
    viewport: { width, height },
    locale: 'ar-LY',
    colorScheme: theme,
    hasTouch: mobile,
    isMobile: mobile,
    deviceScaleFactor: mobile ? 2 : 1,
  });
  await context.addInitScript(() => {
    window.__cls = 0;
    new PerformanceObserver((list) => {
      for (const e of list.getEntries()) if (!e.hadRecentInput) window.__cls += e.value;
    }).observe({ type: 'layout-shift', buffered: true });
  });
  await installMockApi(context, { sessionUser: user });
  await seedSession(context, user, { theme });
  const page = await context.newPage();
  const row = { surface: name, width, theme, steps: {} };
  try {
    await page.goto(`${BASE}${url}`, { waitUntil: 'domcontentloaded' });
    await steps(page, row);
    row.cls = Number(await page.evaluate(() => window.__cls ?? 0).then((v) => v.toFixed(4)));
    row.overflowX = await overflowX(page);
    row.smallTargets = await smallTargets(page);
  } catch (e) {
    row.error = String(e).slice(0, 200);
  }
  report.push(row);
  await context.close();
  const flags = [];
  if (row.overflowX > 1) flags.push(`OVERFLOW +${row.overflowX}px`);
  if (row.smallTargets) flags.push(`SMALL ×${row.smallTargets}`);
  if (row.cls > 0.05) flags.push(`CLS ${row.cls}`);
  console.log(`${name}@${width}-${theme}: ${row.error ? 'FAIL ' + row.error : (flags.length ? flags.join(' · ') : 'clean')}`);
}

/* ── 1. boot splash ─────────────────────────────────────────────── */
await runSurface('splash-390', {
  url: '/student/dashboard', user: STUDENT_USER, width: 390, height: 844, mobile: true, theme: 'light',
  steps: async (page, row) => {
    row.steps.splashOpen = await motionOf(page, '.mdk-splash');
    row.steps.splashLogo = await motionOf(page, '.mdk-splash-logo');
    row.steps.shot = await shoot(page, 'splash-390-light-open');
    await page.waitForTimeout(2400);
    row.steps.splashAfter = await motionOf(page, '.mdk-splash');
    row.steps.shotAfter = await shoot(page, 'splash-390-light-after');
  },
});

/* ── 2. phone drawer (the burger menu at 390) ───────────────────── */
for (const theme of ['light', 'dark']) {
  await runSurface(`drawer-390-${theme}`, {
    url: '/student/dashboard', user: STUDENT_USER, width: 390, height: 844, mobile: true, theme,
    steps: async (page, row) => {
      await page.waitForTimeout(1400);
      await page.locator('[aria-label="فتح القائمة"]').first().click();
      await page.waitForTimeout(450);
      row.steps.drawerOpen = await motionOf(page, '.sidebar');
      row.steps.backdropOpen = await motionOf(page, '.sidebar-backdrop');
      row.steps.shot = await shoot(page, `drawer-390-${theme}-open`);
      await page.locator('[aria-label="إغلاق القائمة"]').first().click();
      row.steps.inDomRightAfterClose = await exists(page, '.sidebar-backdrop');
      row.steps.backdropAtClose = await motionOf(page, '.sidebar-backdrop');
      await page.waitForTimeout(450);
      row.steps.inDomAfterExit = await exists(page, '.sidebar-backdrop');
      row.steps.shotClosed = await shoot(page, `drawer-390-${theme}-closed`);
    },
  });
}

/* ── 3. full-screen menu (desktop surface; 390 is by-design hidden) ──
   r422-a2: the topbar fsm trigger stands down ≤640px (display:none) —
   the phone burger + drawer already speak there, so fsm-390 is not a
   reachable surface; the phone menu IS the drawer (surface 2). */
for (const [width, height, mobile] of [[1440, 900, false]]) {
  for (const theme of ['light', 'dark']) {
    await runSurface(`fsm-${width}-${theme}`, {
      url: '/student/dashboard', user: STUDENT_USER, width, height, mobile, theme,
      steps: async (page, row) => {
        await page.waitForTimeout(1400);
        await page.locator('.topbar-fsm-trigger').first().click();
        await page.waitForTimeout(650);
        row.steps.fsm = await motionOf(page, '.fsm');
        row.steps.rowDelays = await page.evaluate(() =>
          Array.from(document.querySelectorAll('.fsm-item')).map((el) => getComputedStyle(el).animationDelay));
        row.steps.rowAnimation = await page.evaluate(() => {
          const el = document.querySelector('.fsm-item');
          return el ? getComputedStyle(el).animationName : null;
        });
        row.steps.rowCount = await page.evaluate(() => document.querySelectorAll('.fsm-item').length);
        row.steps.closeBtn = await motionOf(page, '.fsm-close');
        row.steps.shot = await shoot(page, `fsm-${width}-${theme}-open`);
        await page.locator('.fsm-close').first().click();
        row.steps.inDomRightAfterClose = await exists(page, '.fsm');
        row.steps.fsmAtClose = await motionOf(page, '.fsm');
        await page.waitForTimeout(450);
        row.steps.inDomAfterExit = await exists(page, '.fsm');
        row.steps.shotClosed = await shoot(page, `fsm-${width}-${theme}-closed`);
      },
    });
  }
}

/* ── 4–7. the specimen page: modal · toast · empty state · skeletons */
for (const [width, height, mobile] of [[390, 844, true], [1440, 900, false]]) {
  for (const theme of ['light', 'dark']) {
    await runSurface(`design-${width}-${theme}`, {
      url: '/__design', user: OWNER_USER, width, height, mobile, theme,
      steps: async (page, row) => {
        await page.waitForTimeout(1400);
        // modal
        await page.getByRole('button', { name: 'افتح Modal' }).first().click();
        await page.waitForTimeout(450);
        row.steps.modalOverlay = await motionOf(page, '.modal-overlay');
        row.steps.modalCard = await motionOf(page, '.modal-card');
        row.steps.shotModal = await shoot(page, `modal-${width}-${theme}-open`);
        await page.getByRole('button', { name: 'إلغاء' }).first().click();
        row.steps.modalInDomRightAfterClose = await exists(page, '.modal-overlay');
        row.steps.modalAtClose = await motionOf(page, '.modal-overlay[data-closing="true"]');
        await page.waitForTimeout(450);
        row.steps.modalInDomAfterExit = await exists(page, '.modal-overlay');
        // toast
        await page.getByRole('button', { name: 'نجاح' }).first().click();
        await page.waitForTimeout(450);
        row.steps.toast = await motionOf(page, '.toast-stack .toast');
        row.steps.shotToast = await shoot(page, `toast-${width}-${theme}-open`);
        const closeBtn = page.locator('.toast-stack .toast button').first();
        if (await closeBtn.count()) await closeBtn.click();
        await page.waitForTimeout(450);
        row.steps.toastInDomAfterExit = await exists(page, '.toast-stack .toast');
        // empty state
        row.steps.emptyState = await motionOf(page, '.state-empty');
        row.steps.emptyTitle = await page.evaluate(() =>
          document.querySelector('.state-empty .state-title')?.textContent?.trim() ?? null);
        row.steps.emptyArt = await page.evaluate(() =>
          !!document.querySelector('.state-empty .empty-state-art, .state-empty .state-icon'));
        row.steps.shotEmpty = await shoot(page, `empty-${width}-${theme}`);
        // skeletons
        row.steps.skeleton = await motionOf(page, '[class*="skeleton"]');
        row.steps.shotSkeleton = await shoot(page, `skeleton-${width}-${theme}`);
      },
    });
  }
}

await browser.close();
writeFileSync(OUT, JSON.stringify({ generatedAt: new Date().toISOString(), base: BASE, report }, null, 2));

/* ranked findings — the ladder gaps first */
const findings = [];
for (const r of report) {
  if (r.error) continue;
  const s = r.steps;
  const tag = `${r.surface}`;
  // The entrance motion lives in the ROWS (fsm-row-in stagger); the
  // container is a static ground by design — check the rows, not .fsm.
  if (s.rowAnimation != null && s.rowAnimation === 'none') findings.push(`${tag}: fsm rows have NO enter animation`);
  if (s.inDomRightAfterClose === false && s.fsm) findings.push(`${tag}: menu VANISHES instantly on close (no exit window)`);
  if (s.rowDelays && s.rowDelays.some((d) => d && !d.startsWith('0s') && /(^|\s)35ms/.test(d)))
    findings.push(`${tag}: fsm stagger uses raw 35ms (untokened)`);
  // The drawer rides TRANSITIONS (transform/opacity), not keyframes —
  // animationName:none is expected there; flag only when neither runs.
  if (s.drawerOpen && s.drawerOpen.animationName === 'none' && s.drawerOpen.transitionDuration === '0s'
    && s.backdropOpen && s.backdropOpen.animationName === 'none' && s.backdropOpen.transitionDuration === '0s')
    findings.push(`${tag}: drawer + backdrop have NO motion`);
  if (s.inDomRightAfterClose === false && s.backdropOpen) findings.push(`${tag}: drawer backdrop vanishes instantly on close`);
  if (s.modalOverlay && s.modalOverlay.animationName === 'none') findings.push(`${tag}: modal overlay has NO enter animation`);
  if (s.toast && s.toast.animationName === 'none') findings.push(`${tag}: toast has NO enter animation`);
  if (s.skeleton && s.skeleton.animationName === 'none' && s.skeleton.animationDuration === '0s')
    findings.push(`${tag}: skeleton has NO shimmer motion`);
  // Only the design specimen renders an empty state; every other
  // surface leaves the field undefined (== null would fire there).
  if (s.emptyTitle === null) findings.push(`${tag}: empty state title missing`);
}
console.log('\nfindings:');
if (!findings.length) console.log('  none');
for (const f of findings) console.log(`  · ${f}`);
console.log('→', OUT);