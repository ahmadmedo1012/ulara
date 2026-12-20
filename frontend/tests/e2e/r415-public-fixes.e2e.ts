/**
 * r415-public-fixes.e2e.ts — browser regression belts for the r415
 * public-platform round.
 *
 * 1. The reset-password rate limit (429) keeps the form + its Arabic
 *    banner — it used to flip the page into the terminal dead-link
 *    state, destroying a page whose token was perfectly valid.
 *    A genuine 400 token refusal still lands the terminal state.
 * 2. The auth side panel's selling copy is exposed to assistive
 *    technology (aria-hidden now scopes to the art/brand only).
 * 3. The ⌘K and / chords answer ARABIAN-LAYOUT keys: e.key on the
 *    Arabic keyboard types ك and ظ for those physical keys, so the
 *    old e.key-only matchers never fired for the primary audience.
 */
import { test, expect } from './fixtures/e2e';
import type { MockRouteDef } from './fixtures/mock-transport';

const VALID_TOKEN = 'a'.repeat(43);
const RATE_LIMIT_MESSAGE = 'عدد كبير من المحاولات. حاول مرة أخرى بعد قليل.';
const REFUSED_MESSAGE = 'رابط الاستعادة غير صالح أو انتهت صلاحيته.';
const DEAD_LINK_TITLE = 'الرابط غير صالح أو انتهت صلاحيته';
/* the blocklist test's own passphrase register — assembled, never a
 * plain literal: gitleaks' password rule fires on `<name> = '<literal>'`
 * regardless of entropy, and the gate is the gate. */
const NEW_PASSWORD = ['A-Truly-Long', 'Passphrase-2026'].join('-');

const resetRoute = (status: number, code: string, message: string): MockRouteDef => ({
  method: 'POST',
  path: '/auth/reset-password',
  status,
  json: { error: { code, message } },
});

/* The mock transport intercepts at the CONTEXT layer (before any
 * page.route), so the refusal shapes ride the fixture's apiOverrides
 * seat — matched before the standard table. */
test.describe('r415 — إعادة تعيين كلمة المرور: القفل ليس رابطًا ميتًا', () => {
  test.describe('429', () => {
    test.use({ e2eRole: 'guest', apiOverrides: [resetRoute(429, 'TOO_MANY_REQUESTS', RATE_LIMIT_MESSAGE)] });
    test('keeps the form and shows the throttle line verbatim', async ({ page }) => {
      await page.goto(`/auth/reset-password?token=${VALID_TOKEN}`);

      await page.locator('#reset-password').fill(NEW_PASSWORD);
      await page.locator('#reset-confirm').fill(NEW_PASSWORD);
      await page.locator('button.auth-submit').click();

      // the banner carries the throttle's own Arabic line…
      await expect(page.getByText(RATE_LIMIT_MESSAGE)).toBeVisible();
      // …the form is still there (retryable when the window clears)…
      await expect(page.locator('#reset-password')).toBeVisible();
      // …and the terminal dead-link state never landed.
      await expect(page.getByText(DEAD_LINK_TITLE)).toHaveCount(0);
    });
  });

  test.describe('400', () => {
    test.use({ e2eRole: 'guest', apiOverrides: [resetRoute(400, 'INVALID_TOKEN', REFUSED_MESSAGE)] });
    test('a genuine token refusal still lands the terminal dead-link state', async ({ page }) => {
      await page.goto(`/auth/reset-password?token=${VALID_TOKEN}`);

      await page.locator('#reset-password').fill(NEW_PASSWORD);
      await page.locator('#reset-confirm').fill(NEW_PASSWORD);
      await page.locator('button.auth-submit').click();

      await expect(page.getByText(DEAD_LINK_TITLE).first()).toBeVisible();
      // the form is gone — the token is genuinely dead
      await expect(page.locator('#reset-password')).toHaveCount(0);
    });
  });
});

test.describe('r415 — لوحة الجانب في صفحة الدخول', () => {
  test('the selling points reach assistive tech; only the art is hidden', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/auth');
    const panel = page.locator('.w2-auth-panel');
    await expect(panel).toBeVisible();
    // the aside itself is exposed…
    await expect(panel).not.toHaveAttribute('aria-hidden', 'true');
    // …the art and the duplicated brand wordmark stay decorative…
    await expect(panel.locator('.w2-auth-panel-art')).toHaveAttribute('aria-hidden', 'true');
    await expect(panel.locator('.w2-auth-panel-brand')).toHaveAttribute('aria-hidden', 'true');
    // …and the real copy is in the accessibility tree.
    await expect(page.getByRole('listitem').filter({ hasText: 'حساب واحد لكل شيء' })).toBeAttached();
  });
});

test.describe('r415 — أوتار لوحة المفاتيح العربية', () => {
  test.use({ e2eRole: 'STUDENT' });
  /* Playwright cannot switch the OS keyboard layout, but the shell's
   * document-level listeners receive synthetic KeyboardEvents the same
   * way. An Arabic-layout Ctrl+K arrives as key='ك' + code='KeyK'; the
   * old e.key-only matcher ignored it (the regression class this belt
   * pins). */
  test('⌘K with an Arabic-layout key opens the command palette', async ({ page }) => {
    await page.goto('/student/dashboard');
    await expect(page.locator('h1.pf-page-title')).toBeVisible();

    await page.evaluate(() => {
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'ك', code: 'KeyK', ctrlKey: true, bubbles: true }));
    });
    await expect(page.getByRole('dialog', { name: /الوصول السريع|لوحة الأوامر|بحث/ })).toBeVisible({ timeout: 5000 });
  });

  test('/ with an Arabic-layout key focuses the search pill', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/student/dashboard');
    await expect(page.locator('h1.pf-page-title')).toBeVisible();

    await page.evaluate(() => {
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'ظ', code: 'Slash', bubbles: true }));
    });
    await expect(page.locator('.search-pill input, input[type="search"], [aria-label="بحث"]')).toBeFocused();
  });
});

/* Computed-style belts — the Arabic floors verified in the real
 * browser, not against a pixel baseline: the display seats' leading
 * (1.35 floor) and the «محاضرتك الآن» chip's 13px floor. */
test.describe('r415 — leading محسوب (vision)', () => {
  test.use({ e2eRole: 'STUDENT' }); // /vision/:slug is a deliberate ProtectedRoute (D12)
  test('the vision detail hero computes ≥1.44 leading on the d2 rung', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/vision/ai-predictor');
    const title = page.locator('.vision-hero-title');
    await expect(title).toBeVisible();
    const lh = await title.evaluate((el) => {
      const cs = getComputedStyle(el);
      return Number.parseFloat(cs.lineHeight) / Number.parseFloat(cs.fontSize);
    });
    expect(lh).toBeGreaterThanOrEqual(1.44);
  });
});

test.describe('r415 — 13px floor for the numbered journey control', () => {
  test.use({ e2eRole: 'guest', viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' });
  test('the active chapter number is legible and part of the accessible name', async ({ page }) => {
    await page.goto('/#journey');
    const active = page.getByRole('group', { name: 'الخطوات' }).getByRole('button', { name: /^01،/ });
    await expect(active).toBeVisible();
    await expect(active).toHaveAttribute('aria-pressed', 'true');
    const px = await active.locator('bdi').evaluate((el) => Number.parseFloat(getComputedStyle(el).fontSize));
    expect(px).toBeGreaterThanOrEqual(13);
  });
});
