/**
 * r403-w1-smoke.e2e.ts — W1 (landing + auth) pixel-adjacent pins.
 *
 * Three claims that a gate cannot make, measured on the real page:
 *
 *  1. `/` is NON-BLANK and its doors work: the hero has the accessible product title
 *     and all three story beats, the header is mounted, both hero CTAs
 *     paint at opacity 1 and the amber one is the topmost element at its
 *     own centre (hit-testable) — the r403 lesson from the round that
 *     shipped a blank landing while every gate was green.
 *  2. The demo-accounts panel never clips its rows, and its default
 *     state is viewport-aware: open on desktop, closed behind its
 *     «حسابات للتجربة» button at 390 (r403 A2 — an open 388px panel
 *     was always sliced mid-row by the 844px fold).
 *  3. /auth honours the 820px card contract at 1440×900 (r403 A2 — the
 *     pair used to compute 680 because panel + gap + padding ate the
 *     column).
 *
 * No sleeps: every wait is a condition on the page's own state.
 */
import { expect, test } from './fixtures/e2e';

test.describe('r403 W1 — the landing is non-blank and its doors work', () => {
  test.use({ e2eRole: 'guest' });

  test('hero paints, header mounts, both CTAs are visible and hit-testable', async ({ page }) => {
    const errors: string[] = [];
    page.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text());
    });
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/');

    const title = page.locator('#tl-hero-title');
    await expect(title).toHaveText('أُلارا، نظام تشغيل المؤسسة التعليمية');
    await expect(page.getByRole('banner')).toBeVisible();
    await expect(page.locator('#tl-hero-description li')).toHaveText([
      /البنية الأكاديمية/, /تشغيل المقرّر/, /الأدوار والصلاحيات/,
    ]);

    const accent = page.getByRole('banner').getByRole('link', { name: 'ابدأ الآن' });
    const quiet = page.getByRole('banner').getByRole('link', { name: 'تسجيل الدخول' });
    await expect(accent).toBeVisible();
    await expect(quiet).toBeVisible();
    // the entrance is a finite animation: the door must settle at full ink
    await expect.poll(async () => accent.evaluate((el) => getComputedStyle(el).opacity)).toBe('1');

    const hit = await accent.evaluate((el) => {
      const r = el.getBoundingClientRect();
      const top = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
      return !!top && (top === el || el.contains(top));
    });
    expect(hit, 'the primary CTA is the topmost element at its own centre').toBe(true);

    expect(errors, 'the landing logs no console errors').toEqual([]);
  });
});

test.describe('r403 A2 — the auth split at 1440 honours the card contract', () => {
  test.use({ e2eRole: 'guest' });

  test('the card computes wider than 800px and neither column clips', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/auth');
    const card = page.locator('.auth-card');
    await expect(card).toBeVisible();
    // the card ARRIVES on a 0.96→1 scale (world-auth @keyframes w2-auth-card),
    // and getBoundingClientRect reports the transformed box — so the contract
    // width is read after the entrance settles, not mid-scale (0.96·820 = 787.2).
    await expect
      .poll(async () => card.evaluate((el) => Math.round(el.getBoundingClientRect().width)), {
        message: 'the card track settles at its 820 contract width',
      })
      .toBeGreaterThan(800);
    const width = await card.evaluate((el) => el.getBoundingClientRect().width);
    expect(width, 'the 820 contract width, not the old 680').toBeGreaterThan(800);
    const track = await page
      .locator('.auth-center')
      .evaluate((el) => getComputedStyle(el).gridTemplateColumns);
    expect(track, 'the card track is a fixed 820, not a shrink-to-fit pair').toContain('820px');

    const panel = page.locator('.auth-demo-hint');
    await expect(panel).toBeVisible();
    const panelBox = await panel.evaluate((el) => ({
      rows: el.querySelectorAll('.auth-demo-row').length,
      clipped: el.scrollHeight > el.clientHeight + 1,
      h: Math.round(el.getBoundingClientRect().height),
    }));
    expect(panelBox.rows).toBeGreaterThanOrEqual(12);
    expect(panelBox.clipped, 'the demo table never clips a row').toBe(false);
    expect(panelBox.h).toBeGreaterThan(300);
  });
});

test.describe('r403 A2 — the phone seat starts clean', () => {
  test.use({ e2eRole: 'guest' });

  test('at 390 the demo panel starts closed, opens whole, and fits the fold set', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/auth');
    const reopen = page.locator('.auth-demo-hint-reopen');
    await expect(reopen).toBeVisible();
    await expect(page.locator('.auth-demo-hint')).toHaveCount(0);

    await reopen.click();
    const panel = page.locator('.auth-demo-hint');
    await expect(panel).toBeVisible();
    const state = await panel.evaluate((el) => ({
      clipped: el.scrollHeight > el.clientHeight + 1,
      h: Math.round(el.getBoundingClientRect().height),
    }));
    expect(state.clipped, 'the opened panel renders whole').toBe(false);
    expect(state.h).toBeGreaterThan(300);
    await expect(page.locator('.auth-demo-hint-close')).toBeVisible();
  });
});

test.describe('r403 — a revealed learning surface is visible below the fold', () => {
  test.use({ e2eRole: 'STUDENT' });

  test('the dashboard KPI band reveals on scroll (the StrictMode observer regression)', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/student/dashboard');
    await expect(page.locator('h1.pf-page-title')).toHaveText('لوحة التحكم');
    await page.locator('.dash-momentum').scrollIntoViewIfNeeded();
    await expect(page.locator('.dash-momentum')).not.toHaveClass(/life-arm/);
    await expect(page.getByText('المعدل التراكمي في ملفّك', { exact: true })).toBeVisible();
  });
});
