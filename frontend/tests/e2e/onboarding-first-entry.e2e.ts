import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import type { Page } from '@playwright/test';
import { test, expect } from './fixtures/e2e';
import { ADMIN_USER, FIXED_NOW_ISO, STUDENT_USER, TEACHER_USER, VALID_LOGIN, meProfile, type FixtureUser } from './fixtures/api-fixtures';
import { installStatefulApi, statefulOk } from './fixtures/mock-transport';

// This spec needs no WebGL. The project's forced software-GL flags made the old
// page's delayed compositor teardown (about 1s after reload) block the main thread
// for 14s+, so launch without them. The executable override is kept.
test.use({ launchOptions: { args: [], ...(process.env.ULARA_E2E_EXECUTABLE ? { executablePath: process.env.ULARA_E2E_EXECUTABLE } : {}) } });

const captureDir = process.env.ULARA_TOUR_CAPTURE_DIR;

async function mockTour(page: Page, user: FixtureUser = STUDENT_USER) {
  const state: { completedAt: string | null; writes: number } = {
    completedAt: null,
    writes: 0,
  };
  await installStatefulApi(page, [
    { method: 'GET', pattern: '**/api/v1/auth/me', fulfill: ({ route }) => statefulOk(route, {
      ...meProfile(user), onboardingCompletedAt: state.completedAt,
    }) },
    { method: 'POST', pattern: '**/api/v1/me/onboarding/complete', fulfill: ({ route }) => {
      state.writes += 1;
      state.completedAt = FIXED_NOW_ISO;
      return statefulOk(route, { onboardingCompletedAt: state.completedAt });
    } },
  ]);
  return state;
}

const flow = (page: Page) => page.locator('.onboarding-flow');
const dialog = (page: Page) => page.getByRole('dialog').filter({ has: flow(page) });
const next = (page: Page) => dialog(page).getByRole('button', { name: 'التالي', exact: true });

test('the first successful web sign-in opens the tour, finish persists once, replay restores focus without writing', async ({ page }) => {
  await page.goto('/auth');
  await page.locator('#auth-email').fill(VALID_LOGIN.email);
  await page.locator('#auth-password').fill(VALID_LOGIN.password);
  const state = await mockTour(page);
  await page.getByRole('button', { name: 'تسجيل الدخول', exact: true }).click();
  await expect(page).toHaveURL(/\/student\/dashboard$/);
  await expect(dialog(page)).toHaveAccessibleName('أهلاً بك في أُلارا');
  await expect(flow(page)).toHaveAttribute('data-frame', '0');
  await expect(next(page)).toBeFocused();
  await page.keyboard.press('ArrowLeft');
  await expect(flow(page)).toHaveAttribute('data-frame', '1');
  await expect(flow(page).locator('.onboarding-flow-frame')).toHaveCSS('animation-name', 'onboarding-frame-in');
  await page.keyboard.press('ArrowRight');
  await expect(flow(page)).toHaveAttribute('data-frame', '0');
  await expect(flow(page).locator('.onboarding-flow-frame')).toHaveCSS('animation-name', 'onboarding-frame-in-back');
  for (const frame of ['1', '2', '3']) {
    await next(page).click();
    await expect(flow(page)).toHaveAttribute('data-frame', frame);
  }
  await expect(dialog(page)).toHaveAccessibleName('مرحباً يا طالب');
  await dialog(page).getByRole('button', { name: 'لنبدأ', exact: true }).click();
  await expect(dialog(page)).toHaveCount(0);
  await expect.poll(() => state.writes).toBe(1);
  await page.reload();
  await expect(page.getByRole('heading', { name: 'لوحة التحكم', exact: true })).toBeVisible();
  await expect(dialog(page)).toHaveCount(0);
  const replay = page.getByRole('button', { name: 'إعادة عرض الجولة', exact: true });
  await replay.click();
  await expect(flow(page)).toHaveAttribute('data-frame', '0');
  await expect(next(page)).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(dialog(page)).toHaveCount(0);
  await expect(replay).toBeFocused();
  expect(state.writes).toBe(1);
});

test.describe('authorized signed-in fixtures', () => {
  test.use({ e2eRole: 'STUDENT', reducedMotion: 'reduce' });

  test('a deep link does not auto-open the tour before home; skip persists and does not reopen', async ({ page }) => {
    const state = await mockTour(page);
    await page.goto('/student/courses');
    await expect(page.locator('h1')).toBeVisible();
    await expect(dialog(page)).toHaveCount(0);
    await page.goto('/student/dashboard');
    await expect(dialog(page)).toBeVisible();
    await expect(next(page)).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(dialog(page).getByRole('button', { name: 'تخطّي', exact: true })).toBeFocused();
    await page.keyboard.press('Shift+Tab');
    await expect(next(page)).toBeFocused();
    await dialog(page).getByRole('button', { name: 'تخطّي', exact: true }).click();
    await expect.poll(() => state.writes).toBe(1);
    await expect(dialog(page)).toHaveCount(0);
    await page.reload();
    await expect(page.getByRole('heading', { name: 'لوحة التحكم', exact: true })).toBeVisible();
    await expect(dialog(page)).toHaveCount(0);
  });

  test('all steps stay operable at 320px with 200% text enlargement', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 740 });
    await mockTour(page);
    await page.goto('/student/dashboard');
    await expect(dialog(page)).toBeVisible();
    // The app's fluid root and px floors are intentional. Double the
    // *rendered text* in the dialog rather than assume changing rem doubles it.
    const textSizes = await page.evaluate(() => [
      '.onboarding-flow-label', '.onboarding-flow-skip', '.onboarding-flow-progress li',
      '.onboarding-flow-step', '.onboarding-flow-headline', '.onboarding-flow-body',
      '.onboarding-flow-hint', '.onboarding-tour-art figcaption', '.onboarding-flow-control',
    ].map(selector => ({ selector, size: Number.parseFloat(getComputedStyle(document.querySelector(selector)!).fontSize) })));
    await page.route('**/__tour-test-text.css', route => route.fulfill({
      contentType: 'text/css',
      body: textSizes.map(({ selector, size }) =>
        `.onboarding-flow ${selector} { font-size: ${size * 2}px !important; }`).join('\n'),
    }));
    await page.addStyleTag({ url: '/__tour-test-text.css' });
    for (const { selector, size } of textSizes) {
      await expect.poll(() => page.locator(selector).first().evaluate(el => Number.parseFloat(getComputedStyle(el).fontSize))).toBeCloseTo(size * 2, 1);
    }
    for (let frame = 0; frame < 4; frame++) {
      await expect(flow(page)).toHaveAttribute('data-frame', String(frame));
      await expect(flow(page).locator('[aria-current="step"]')).toHaveCount(1);
      const card = await dialog(page).boundingBox();
      expect(card).not.toBeNull();
      expect(card!.x).toBeGreaterThanOrEqual(0);
      expect(card!.x + card!.width).toBeLessThanOrEqual(320);
      expect(await flow(page).evaluate(el => el.scrollWidth)).toBeLessThanOrEqual(await flow(page).evaluate(el => el.clientWidth));
      const primary = frame === 3 ? dialog(page).getByRole('button', { name: 'لنبدأ', exact: true }) : next(page);
      await expect(primary).toBeFocused();
      await expect(primary).toBeInViewport({ ratio: 1 });
      const reading = flow(page).locator('.onboarding-flow-reading');
      expect(await reading.evaluate(el => el.scrollWidth)).toBeLessThanOrEqual(await reading.evaluate(el => el.clientWidth));
      const title = await flow(page).locator('.onboarding-flow-headline').boundingBox();
      const visibleReading = await reading.boundingBox();
      expect(title!.y).toBeGreaterThanOrEqual(visibleReading!.y);
      expect(title!.y + title!.height).toBeLessThanOrEqual(visibleReading!.y + visibleReading!.height);
      expect(await primary.evaluate(el => {
        const r = el.getBoundingClientRect();
        return el.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2));
      })).toBe(true);
      if (await reading.evaluate(el => el.scrollHeight > el.clientHeight)) {
        await page.keyboard.press('PageDown');
        await expect.poll(() => reading.evaluate(el => el.scrollTop)).toBeGreaterThan(0);
        await expect(primary).toBeFocused();
        if (captureDir && frame === 3) {
          await mkdir(captureDir, { recursive: true });
          await page.screenshot({ path: join(captureDir, 'tour-320-zoom-4-scrolled.png'), animations: 'disabled' });
        }
        await page.keyboard.press('PageUp');
        await expect.poll(() => reading.evaluate(el => el.scrollTop)).toBe(0);
      }
      if (captureDir) {
        await mkdir(captureDir, { recursive: true });
        await page.screenshot({ path: join(captureDir, `tour-320-zoom-${frame + 1}.png`), animations: 'disabled' });
      }
      if (frame < 3) await page.keyboard.press('Enter');
    }
  });

  // Optional full-viewport evidence, never a screenshot-baseline rewrite.
  for (const theme of ['light', 'dark'] as const) {
    test.describe(theme, () => {
      test.use({ themeSeed: theme, colorScheme: theme });
      test(`dialog has no automated WCAG AA violations in ${theme}`, async ({ page }) => {
        await mockTour(page);
        await page.goto('/student/dashboard');
        await expect(dialog(page)).toBeVisible();
        await expect(flow(page).locator('.onboarding-flow-frame')).toHaveCSS('animation-name', 'none');
        await page.addScriptTag({ path: '../node_modules/axe-core/axe.min.js' });
        for (let frame = 0; frame < 4; frame++) {
          await expect(flow(page)).toHaveAttribute('data-frame', String(frame));
          const violations = await page.evaluate(async () => {
            const axe = (window as unknown as { axe: typeof import('axe-core') }).axe;
            const result = await axe.run('.modal-card:has(> .onboarding-flow)', {
              runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] },
            });
            return result.violations.map(v => ({ id: v.id, nodes: v.nodes.map(n => n.target) }));
          });
          expect(violations).toEqual([]);
          if (frame < 3) await next(page).click();
        }
      });
      for (const viewport of [{ width: 390, height: 844 }, { width: 768, height: 1024 }, { width: 1440, height: 900 }]) {
        test(`captures all four frames at ${viewport.width} in ${theme}`, async ({ page }) => {
          test.skip(!captureDir, 'Set ULARA_TOUR_CAPTURE_DIR to collect local visual proof.');
          await mkdir(captureDir!, { recursive: true });
          await page.setViewportSize(viewport);
          await page.emulateMedia({ colorScheme: theme });
          await mockTour(page);
          await page.goto('/student/dashboard');
          await expect(dialog(page)).toBeVisible();
          await page.evaluate(() => document.fonts.ready);
          await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
          for (let frame = 0; frame < 4; frame++) {
            await expect(flow(page)).toHaveAttribute('data-frame', String(frame));
            await page.screenshot({ path: join(captureDir!, `tour-${viewport.width}-${theme}-${frame + 1}.png`), animations: 'disabled' });
            if (frame < 3) await next(page).click();
          }
        });
      }
    });
  }
});

for (const { role, user, route, motif, heading, viewport, theme } of [
  { role: 'TEACHER', user: TEACHER_USER, route: '/teacher/dashboard', motif: 'teaching-board', heading: 'مرحباً بك أستاذنا', viewport: { width: 768, height: 1024 }, theme: 'dark' },
  { role: 'ADMIN', user: ADMIN_USER, route: '/admin/dashboard', motif: 'institution-tree', heading: 'مرحباً بك في إدارة المؤسسة', viewport: { width: 390, height: 844 }, theme: 'light' },
] as const) {
  test.describe(`role-specific ${role} tour`, () => {
    test.use({ e2eRole: role, themeSeed: theme, colorScheme: theme, reducedMotion: 'reduce', viewport });
    test('auto-opens on the right home and ends with its own role artwork and language', async ({ page }) => {
      const state = await mockTour(page, user);
      await page.goto(route);
      await expect(dialog(page)).toBeVisible();
      for (const frame of ['1', '2', '3']) {
        await next(page).click();
        await expect(flow(page)).toHaveAttribute('data-frame', frame);
      }
      await expect(dialog(page)).toHaveAccessibleName(heading);
      await expect(flow(page).locator(`[data-art-role="${role}"] [data-art-motif="${motif}"]`)).toHaveCount(1);
      expect(state.writes).toBe(0);
      if (captureDir) {
        await mkdir(captureDir, { recursive: true });
        await page.screenshot({ path: join(captureDir, `tour-role-${role}-${viewport.width}-${theme}.png`), animations: 'disabled' });
      }
    });
  });
}
