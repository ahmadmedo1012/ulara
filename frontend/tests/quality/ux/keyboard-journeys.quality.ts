/**
 * tests/quality/ux/keyboard-journeys.quality.ts — the keyboard-journey
 * quality belt (Subagent B, ux-a11y round 2 · 2026-12-11).
 *
 * Contract under test (docs/audits/20261211/SUBAGENT-B-UX-A11Y.md §4):
 *
 *   1. The keyboard reaches the PRIMARY CTA on `/` and `/auth`, and the
 *      focused control shows a VISIBLE focus indicator (the token ring:
 *      non-zero outline or box-shadow — `outline: none` alone is a fail).
 *   2. ZERO unnamed focusables on `/auth` and `/student/dashboard` —
 *      every tab stop exposes an accessible name (label/aria-label/
 *      text content) or is a labeled form control.
 *   3. Escape dismisses any open panel — the auth demo-accounts panel
 *      and the shell notification panel both close on Esc, and the
 *      notification panel returns focus to its bell.
 *
 * Rides the SAME hermetic fixture stack as the `e2e` project (mock
 * transport, role seeding, frozen clock) — see tests/e2e/fixtures/e2e.ts.
 * The `quality` project in playwright.config.ts points at tests/quality
 * with testMatch /\.quality\.ts$/ (never collected by vitest).
 *
 * Run: cd frontend && ULARA_E2E_BASE_URL=http://localhost:<port> \
 *        npx playwright test tests/quality/ux --project=quality
 */
import { test, expect } from '../../e2e/fixtures/e2e';

/** The token focus indicator: a non-zero outline OR a box-shadow ring. */
async function expectVisibleFocus(
  page: import('@playwright/test').Page,
  desc: string,
): Promise<void> {
  const indicator = await page.evaluate(() => {
    const el = document.activeElement as HTMLElement | null;
    if (!el || el === document.body) return 'NO-ACTIVE-ELEMENT';
    const cs = getComputedStyle(el);
    const outline = `${cs.outlineStyle} ${cs.outlineWidth}`;
    const ring = cs.boxShadow !== 'none';
    return { el: el.tagName.toLowerCase(), outline, ring, width: el.getBoundingClientRect().width };
  });
  expect(
    indicator,
    `${desc}: focused element must show a visible focus indicator (outline or ring)`,
  ).toBeTruthy();
  const { outline, ring } = indicator as { outline: string; ring: boolean };
  const visible = ring || !outline.startsWith('none');
  expect(visible, `${desc}: no visible focus indicator on ${JSON.stringify(indicator)}`).toBe(true);
}

test.describe('keyboard journeys — public surfaces (guest)', () => {
  test('/ — the keyboard reaches the primary CTA with visible focus', async ({ page }) => {
    await page.goto('/');
    await page.waitForLoadState('networkidle');

    // Walk the tab stops until a control whose name names the entry
    // action (تسجيل الدخول / ابدأ) — the landing's primary CTA family.
    let reached: string | null = null;
    for (let i = 0; i < 30; i++) {
      await page.keyboard.press('Tab');
      const name = await page.evaluate(() => {
        const el = document.activeElement as HTMLElement | null;
        if (!el || el === document.body) return '';
        return (el.getAttribute('aria-label') ?? el.textContent?.trim() ?? '').slice(0, 60);
      });
      if (name.includes('تسجيل الدخول') || name.includes('ابدأ')) {
        reached = name;
        break;
      }
    }
    expect(reached, 'keyboard never reached a primary CTA (تسجيل الدخول/ابدأ) on /').not.toBeNull();
    await expectVisibleFocus(page, '/ primary CTA');
  });

  test('/auth — the keyboard reaches the submit CTA with visible focus', async ({ page }) => {
    await page.goto('/auth');
    await page.waitForLoadState('networkidle');

    const submit = page.getByRole('button', { name: 'تسجيل الدخول' });
    await expect(submit).toBeAttached();
    // Tab-walk (not .focus()) — the CONTRACT is keyboard reachability.
    let reached = false;
    for (let i = 0; i < 40; i++) {
      await page.keyboard.press('Tab');
      const isSubmit = await page.evaluate(() => {
        const el = document.activeElement as HTMLElement | null;
        return !!el && el.tagName === 'BUTTON' && el.getAttribute('type') === 'submit';
      });
      if (isSubmit) {
        reached = true;
        break;
      }
    }
    expect(reached, 'keyboard never reached the /auth submit button').toBe(true);
    await expectVisibleFocus(page, '/auth submit CTA');
  });
});

/** Visible, tabbable, and UNNAMED focusables on a route. */
async function unnamedFocusables(page: import('@playwright/test').Page): Promise<string[]> {
  return page.evaluate(() =>
    Array.from(
      document.querySelectorAll<HTMLElement>(
        'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
      ),
    )
      .filter((el) => {
        const r = el.getBoundingClientRect();
        if (!(r.width > 0 && r.height > 0)) return false;
        const cs = getComputedStyle(el);
        if (cs.visibility === 'hidden' || cs.display === 'none') return false;
        return true;
      })
      .filter((el) => {
        const named =
          !!el.getAttribute('aria-label') ||
          !!el.getAttribute('aria-labelledby') ||
          !!el.textContent?.trim() ||
          (!!('labels' in el) && !!((el as HTMLInputElement).labels?.length));
        return !named;
      })
      .map((el) => `${el.tagName.toLowerCase()}[class=${String(el.className).slice(0, 50)}]`),
  );
}

test.describe('keyboard journeys — zero unnamed focusables', () => {
  test('/auth exposes zero unnamed focusables', async ({ page }) => {
    await page.goto('/auth');
    await page.waitForLoadState('networkidle');
    expect(await unnamedFocusables(page)).toEqual([]);
  });

  test.describe('authed shell', () => {
    test.use({ e2eRole: 'STUDENT' });

    test('/student/dashboard exposes zero unnamed focusables', async ({ page }) => {
      await page.setViewportSize({ width: 390, height: 844 });
      await page.goto('/student/dashboard');
      await page.waitForLoadState('networkidle');
      await expect(page.getByRole('banner').getByRole('button', { name: 'فتح القائمة', exact: true })).toBeVisible({ timeout: 15000 });
      await expect(page.locator('.bottom-nav')).toHaveCount(0);
      expect(await unnamedFocusables(page)).toEqual([]);
    });
  });
});

test.describe('keyboard journeys — Escape dismisses any open panel', () => {
  test('/auth — Escape dismisses the demo-accounts panel', async ({ page }) => {
    await page.goto('/auth');
    await page.waitForLoadState('networkidle');

    const region = page.getByRole('region', { name: 'حسابات تجريبية للتجربة السريعة' });
    // The panel starts open in every build (owner rule 2026-11-12). If a
    // future build flips that default, open it via the chip first — the
    // Esc CONTRACT below does not change.
    if (!(await region.isVisible().catch(() => false))) {
      await page.getByRole('button', { name: 'الحسابات التجريبية' }).click();
    }
    await expect(region).toBeVisible();

    await page.keyboard.press('Escape');
    await expect(region).not.toBeVisible();
  });

  test.describe('authed shell', () => {
    test.use({ e2eRole: 'STUDENT' });

    test('/student/dashboard — Escape dismisses the notification panel and restores focus to the bell', async ({ page }) => {
      await page.setViewportSize({ width: 390, height: 844 });
      await page.goto('/student/dashboard');
      await page.waitForLoadState('networkidle');
      await expect(page.locator('.topbar-notif')).toBeVisible({ timeout: 15000 });

      await page.locator('.topbar-notif').click();
      const panel = page.locator('.notification-panel');
      await expect(panel).toBeVisible();

      await page.keyboard.press('Escape');
      await expect(panel).toHaveCount(0);
      // Focus returns to the trigger (the shared trap's restore contract).
      await expect(page.locator('.topbar-notif')).toBeFocused();
    });
  });
});
