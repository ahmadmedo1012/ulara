/**
 * focus-keyboard.e2e.ts — keyboard operability + focus visibility
 * (R305 Task 4).
 *
 * Pinned contracts:
 *   1. On /auth the FIRST Tab stop is a real interactive element
 *      (the «الصفحة الرئيسية» chrome link — DOM order, no focus steal).
 *   2. The login form is FULLY operable by keyboard: fill both fields
 *      (focus + type), press Enter in the password field → the native
 *      form submit fires → the mock login succeeds → the app navigates
 *      to the student role home. No mouse click anywhere.
 *   3. Focus-visible: keyboard-focusing the primary submit button
 *      paints the universal :focus-visible ring (motion.css) —
 *      computed outline-style «solid» with a real width, while the
 *      same button focused by MOUSE shows no outline (base.css's
 *      :focus:not(:focus-visible) rule).
 *   4. Skip links: both emitters (AppShell «تخطَّ إلى المحتوى
 *      الرئيسي», CollegesLayout guest «تخطَّ إلى المحتوى») are the
 *      first Tab stop in their chrome, become visible on focus, and
 *      Enter focuses #main-content in AppShell and #main in public chrome.
 */
import { test, expect } from './fixtures/qa';
import { VALID_LOGIN } from './fixtures/qa-transport';
import { readFocusRing, ringPainted } from './fixtures/qa-checks';

test.describe('لوحة الدخول — لوحة المفاتيح', () => {
  test('أول Tab يصل إلى أول عنصر تفاعلي (رابط الصفحة الرئيسية)', async ({ page }) => {
    await page.goto('/auth');
    await expect(page.locator('h1.auth-form-title')).toHaveText('مرحبا بعودتك');

    await page.keyboard.press('Tab');
    const active = await page.evaluate(() => ({
      tag: document.activeElement?.tagName,
      cls: document.activeElement?.className,
      text: (document.activeElement?.textContent ?? '').trim(),
    }));
    expect(active.tag, 'the first Tab stop must be an interactive element').toBe('A');
    /* r369: PublicShell opens with the skip link, the first Tab stop */
    expect(active.text).toContain('تخطَّ إلى المحتوى');
  });

  test('النموذج قابل للتشغيل بالكامل بلوحة المفاتيح (تعبئة + Enter يرسل)', async ({ page }) => {
    await page.goto('/auth');
    await expect(page.locator('h1.auth-form-title')).toHaveText('مرحبا بعودتك');

    // Keyboard-only path: focus the first field via Tab navigation is
    // slow to reason about — page.focus() is the keyboard-equivalent
    // programmatic focus (same focus() call a Tab would trigger), then
    // every character is typed through the real key events.
    await page.locator('#auth-email').focus();
    await page.keyboard.type(VALID_LOGIN.email);
    await page.locator('#auth-password').focus();
    await page.keyboard.type(VALID_LOGIN.password);
    // Enter inside a text input submits the owning <form> — no click.
    await page.keyboard.press('Enter');

    await expect(page).toHaveURL(/\/student\/dashboard$/);
  });

  test('حلقة التركيز الظاهرة: لوحة المفاتيح ترسم الحلقة، والفأرة لا ترسمها', async ({ page }) => {
    await page.goto('/auth');
    await expect(page.locator('h1.auth-form-title')).toHaveText('مرحبا بعودتك');

    // Keyboard focus (Shift+Tab walks back to the submit button from
    // the demo chip / register prompt — the button is the LAST control
    // before the prompt paragraph in most boots; we simply walk until
    // the submit button owns focus, deterministically capped).
    const submit = page.getByRole('button', { name: 'تسجيل الدخول' });
    for (let i = 0; i < 40; i++) {
      const isSubmit = await page.evaluate(
        () => document.activeElement?.classList.contains('auth-submit') ?? false,
      );
      if (isSubmit) break;
      await page.keyboard.press('Tab');
    }
    await expect(submit).toBeFocused();
    /* The world ring blooms on a spring (world-auth.css), so wait for
       the end state before reading it. */
    await expect
      .poll(async () => ringPainted(await readFocusRing(page, '.auth-submit')), { timeout: 5_000 })
      .toBe(true);
    const kbRing = await readFocusRing(page, '.auth-submit');
    /* r416 re-key: the world look owns ONE ring, drawn as a two-layer
       box-shadow (3px paper gap + 5px royal) by world/theme.css; the
       r305-era outline-only probe missed it and, worse, hid a real
       defect (the auth CTA's card shadow replaced the ring entirely).
       The intent is unchanged: keyboard focus MUST paint a visible
       ring, mouse focus MUST NOT. */
    expect(kbRing.focusVisible, ':focus-visible must match on the keyboard-focused CTA').toBe(true);
    expect(
      ringPainted(kbRing),
      `:focus-visible must paint the focus ring (outline «${kbRing.style} ${kbRing.width}», box-shadow «${kbRing.boxShadow}»)`,
    ).toBe(true);

    // Mouse focus on a NON-submitting control: :focus:not(:focus-visible)
    // must suppress the ring (no outline on pointer focus). The seat
    // history: the forgot-password link (now navigates), then the demo
    // FILL button (filled only — the owner's 2026-11-12 rule made it
    // «دخول سريع»: ONE tap fills AND submits, so it navigates away and
    // can no longer hold the pointer-focus contract). The password
    // VISIBILITY TOGGLE is the stable seat: type=button, no navigation,
    // stays mounted, keeps focus.
    // NOTE: the class selector, not the accessible name — clicking the
    // toggle FLIPS its aria-label (إظهار ↔ إخفاء), so a name-based
    // locator stops matching its own element after the click.
    const toggle = page.locator('.auth-input-toggle');
    await expect(toggle).toBeVisible();
    await toggle.click();
    await expect(toggle).toBeFocused();
    const mouseRing = await readFocusRing(page, '.auth-input-toggle');
    expect(
      ringPainted(mouseRing),
      `mouse focus must NOT paint the ring (got style=${mouseRing.style}, width=${mouseRing.width}, box-shadow=${mouseRing.boxShadow})`,
    ).toBe(false);
  });
});

test.describe('رابط التخطّي — هيكل التطبيق', () => {
  test.use({ qaRole: 'STUDENT' });

  test('أول Tab يصل إلى «تخطَّ إلى المحتوى الرئيسي» وEnter ينقل التركيز إلى #main-content', async ({ page }) => {
    await page.goto('/training');
    await expect(page.getByRole('heading', { level: 1, name: 'التطوير الذاتي' })).toBeVisible();

    const skipLink = page.locator('a.skip-link');
    await page.keyboard.press('Tab');
    await expect(skipLink).toBeFocused();
    // The base.css contract: visually hidden until focused (the
    // transform swap parks it inside the viewport's safe top margin).
    await expect(skipLink).toBeVisible();

    const main = page.getByRole('main');
    await expect(main).toHaveCount(1);
    await expect(main).toHaveAttribute('id', 'main');
    const content = main.getByRole('region', { name: 'المحتوى الرئيسي', exact: true });
    await expect(content).toHaveAttribute('id', 'main-content');
    await expect(content).toHaveAttribute('tabindex', '0');
    await expect(skipLink).toHaveAttribute('href', '#main-content');
    await page.keyboard.press('Enter');
    await expect(content).toBeFocused();
  });
});

test.describe('رابط التخطّي — قناة الكلّيّات للزائر', () => {
  test('«تخطَّ إلى المحتوى» هو أول نقطة توقف ويعمل بمفتاح الإدخال', async ({ page }) => {
    await page.goto('/colleges');
    await expect(page.getByRole('heading', { level: 1, name: 'كلياتك تُبنى على أُلارا' })).toBeVisible();

    const skipLink = page.locator('a.skip-link');
    await expect(skipLink).toHaveText('تخطَّ إلى المحتوى');
    await page.keyboard.press('Tab');
    await expect(skipLink).toBeFocused();

    await page.keyboard.press('Enter');
    const focusOnMain = await page.evaluate(() => document.activeElement?.id ?? '');
    expect(focusOnMain).toBe('main');
  });
});
