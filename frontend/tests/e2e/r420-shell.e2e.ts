/**
 * r420d A — logged-in shell audit captures (student / teacher / admin /
 * course detail). Hermetic mock transport (fixtures/e2e.ts): seeded
 * session, frozen clock, no backend. Extends the r420-home pattern:
 * settled frames at 1440x900 + 390x844, a top-strip crop for the
 * sidebar/topbar seam, a scrolled frame, and (390) the drawer-open
 * frame so drawer vs bottom-nav collision zones are inspectable.
 * Geometry probes (console.log, prefixed [r420d-geo]) record the
 * sidebar/topbar/bottom-nav/content boxes + horizontal overflow so
 * overlap findings carry numbers, not impressions.
 */
import { test, expect } from './fixtures/e2e';
import type { Page } from '@playwright/test';

async function geometry(page: Page, tag: string) {
  const geo = await page.evaluate(() => {
    const box = (sel: string) => {
      const el = document.querySelector(sel);
      if (!el) return null;
      const r = el.getBoundingClientRect();
      const cs = getComputedStyle(el);
      return {
        x: Math.round(r.x), y: Math.round(r.y),
        w: Math.round(r.width), h: Math.round(r.height),
        pos: cs.position, z: cs.zIndex,
      };
    };
    const content = document.querySelector('.content');
    return {
      vw: window.innerWidth, vh: window.innerHeight,
      docOverflowX: document.documentElement.scrollWidth - window.innerWidth,
      sidebar: box('.sidebar'),
      topbar: box('.topbar'),
      bottomNav: box('.bottom-nav'),
      content: box('.content'),
      contentScrollW: content ? content.scrollWidth - content.clientWidth : null,
      topbarButtons: Array.from(document.querySelectorAll('.topbar button')).map((b) => b.getAttribute('aria-label') ?? b.textContent?.trim().slice(0, 20)),
      canvases: Array.from(document.querySelectorAll('canvas')).map((c) => { const r = c.getBoundingClientRect(); return { w: Math.round(r.width), h: Math.round(r.height) }; }),
      statValue: (() => {
        const el = document.querySelector('.stat-value');
        if (!el) return null;
        const cs = getComputedStyle(el);
        return { text: el.textContent, font: cs.fontFamily, size: cs.fontSize, ls: cs.letterSpacing, dir: cs.direction };
      })(),
      ledgerTitle: (() => {
        const el = document.querySelector('.ledger-title');
        if (!el) return null;
        const cs = getComputedStyle(el);
        return { text: el.textContent, font: cs.fontFamily, size: cs.fontSize, ls: cs.letterSpacing, fw: cs.fontWeight };
      })(),
      topbarTitle: (() => {
        const el = document.querySelector('.topbar-title');
        if (!el) return null;
        const cs = getComputedStyle(el);
        const r = el.getBoundingClientRect();
        return { text: el.textContent?.trim().slice(0, 50), w: Math.round(r.width), scrollW: el.scrollWidth, clientW: el.clientWidth, overflow: cs.overflow, whiteSpace: cs.whiteSpace, pos: cs.position };
      })(),
      firstHeading: (() => {
        const h = document.querySelector('.content h1');
        if (!h) return null;
        const r = h.getBoundingClientRect();
        return { y: Math.round(r.y), text: (h.textContent ?? '').trim().slice(0, 40) };
      })(),
    };
  });
  console.log(`[r420d-geo] ${tag} ${JSON.stringify(geo)}`);
  return geo;
}

async function capture(page: Page, path: string, tag: string, opts?: { drawer?: boolean }) {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(path);
  await page.waitForTimeout(3400);
  // NOTE (r420d probes): the hermetic fixture freezes Date.now()
  // (setFixedTime; measured delta 0 over 400ms, clock.resume() does
  // not unfreeze). Chart.js' animator reads Date.now(), so chart
  // datasets freeze at frame 0 in EVERY hermetic capture — bars at
  // width 0, lines on the baseline (values/labels still draw). That
  // is a harness artifact, verified against chart.js Animator source
  // (anims.start = Date.now()); in a real browser the 380ms animation
  // completes. Do not "fix" product charts from these frames.
  await page.screenshot({ path: `/tmp/r420d-${tag}-1440.png` });
  await page.screenshot({
    path: `/tmp/r420d-${tag}-1440-top.png`,
    clip: { x: 0, y: 0, width: 1440, height: 340 },
  });
  const g1440 = await geometry(page, `${tag}-1440`);
  expect(g1440.docOverflowX, `${tag} 1440 horizontal overflow`).toBeLessThanOrEqual(1);

  // Scrolled frame: fixed-header vs content seam under motion.
  await page.evaluate(() => {
    document.querySelector('.content')?.scrollTo({ top: 520 });
  });
  await page.waitForTimeout(700);
  await page.screenshot({ path: `/tmp/r420d-${tag}-1440-scrolled.png` });

  await page.setViewportSize({ width: 390, height: 844 });
  await page.reload();
  await page.waitForTimeout(3400);
  await page.screenshot({ path: `/tmp/r420d-${tag}-390.png` });
  const g390 = await geometry(page, `${tag}-390`);
  expect(g390.docOverflowX, `${tag} 390 horizontal overflow`).toBeLessThanOrEqual(1);

  if (opts?.drawer) {
    const burger = page.locator('.topbar-mobile-toggle');
    if (await burger.isVisible().catch(() => false)) {
      await burger.click();
      await page.waitForTimeout(900);
      await page.screenshot({ path: `/tmp/r420d-${tag}-390-drawer.png` });
      await geometry(page, `${tag}-390-drawer`);
      await page.keyboard.press('Escape');
      await page.waitForTimeout(500);
    }
  }
}

test.describe('r420d shell audit — student', () => {
  test.use({ e2eRole: 'STUDENT' });
  test('student dashboard + course detail', async ({ page }) => {
    await capture(page, '/student/dashboard', 'student', { drawer: true });
    await expect(
      page.locator('section[aria-label="الخطوة التعليمية التالية"]'),
    ).toBeVisible({ timeout: 15000 });
    // 390 topbar: the current-page crumb must carry the full page name
    // (r420d: the decorative home glyph + flex-shrink:0 crumb used to
    // squeeze it to «لوح…» on every role at phone width).
    const crumb = await page.evaluate(() => {
      const el = document.querySelector('.r404-crumb-page');
      return el ? { text: el.textContent?.trim(), scrollW: el.scrollWidth, clientW: el.clientWidth } : null;
    });
    console.log(`[r420d-crumb] ${JSON.stringify(crumb)}`);
    expect(crumb?.scrollW ?? 0, '390 crumb-page truncated').toBeLessThanOrEqual((crumb?.clientW ?? 0) + 1);

    await capture(page, '/student/courses/offr_e2e_algorithms', 'course');
    await expect(page.locator('.content h1')).toContainText('الخوارزميات', { timeout: 15000 });
  });
});

test.describe('r420d shell audit — teacher', () => {
  test.use({ e2eRole: 'TEACHER' });
  test('teacher dashboard', async ({ page }) => {
    await capture(page, '/teacher/dashboard', 'teacher', { drawer: true });
    await expect(page.locator('.content h1').first()).toBeVisible({ timeout: 15000 });
  });
});

test.describe('r420d shell audit — admin', () => {
  test.use({ e2eRole: 'ADMIN' });
  test('admin dashboard', async ({ page }) => {
    await capture(page, '/admin/dashboard', 'admin', { drawer: true });
    await expect(page.locator('.content h1')).toContainText('لوحة إدارة المؤسسة', { timeout: 15000 });
    // r420e · A — the longest role name must also fit whole at 390
    // (r420d's student pin held at a 90px seat; admin's 18-char name
    // ellipsized to «لوحة إدارة ا…» until the fsm trigger stood down
    // ≤640 and the segment took the caption rung — app-shell.css).
    const crumb = await page.evaluate(() => {
      const el = document.querySelector('.r404-crumb-page');
      return el ? { text: el.textContent?.trim(), scrollW: el.scrollWidth, clientW: el.clientWidth } : null;
    });
    console.log(`[r420e-crumb] ${JSON.stringify(crumb)}`);
    expect(crumb?.text, 'admin 390 crumb carries the full page name').toBe('لوحة إدارة المؤسسة');
    expect(crumb?.scrollW ?? 0, 'admin 390 crumb-page truncated').toBeLessThanOrEqual((crumb?.clientW ?? 0) + 1);
  });
});
