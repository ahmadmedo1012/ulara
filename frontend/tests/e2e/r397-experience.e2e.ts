import { expect, test } from '@playwright/test';

test.describe('r397 — The Ulara Experience (تجربة أُلارا)', () => {
  test('renders Experience Acts 0..V, path drawing, mastery ring, keyboard equivalence, and header CTA', async ({ page }) => {
    const pageErrors: string[] = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));

    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/?seed=397&t=1.2');

    // Wait for lazy ExperienceShell to mount
    const root = page.locator('.exp-root');
    await expect(root).toBeVisible({ timeout: 10000 });
    await expect(root).toHaveAttribute('dir', 'rtl');

    // Header "ابدأ" always visible
    await expect(page.locator('.exp-header a', { hasText: 'ابدأ' })).toBeVisible();
    await expect(page.locator('.exp-header a', { hasText: 'دخول' })).toBeVisible();

    // Act 0 -> Audio muted by default, opt out advances to Act 1
    await page.getByRole('button', { name: 'لا' }).click();
    await expect(root).toHaveAttribute('data-act', '1');

    // Act I -> Tap settles chaos & reveals mantra, then advances to Act 2
    await page.locator('.exp-hold-btn').click();
    await expect(page.locator('.exp-mantra-band')).toBeVisible();
    await page.locator('.exp-hold-btn').click();
    await expect(root).toHaveAttribute('data-act', '2');

    // Act II -> Choose teacher role, persists in sessionStorage
    await page.getByRole('button', { name: /أستاذ/ }).click();
    const storedRole = await page.evaluate(() => sessionStorage.getItem('ulara-exp-role'));
    expect(storedRole).toBe('teacher');
    await page.getByRole('button', { name: /ارسم مسارك/ }).click();
    await expect(root).toHaveAttribute('data-act', '3');

    // Act III -> Keyboard station sealing (Enter seals stations & updates ring)
    for (let i = 0; i < 6; i++) {
      await page.keyboard.press('Enter');
      await page.keyboard.press('ArrowLeft');
    }
    await expect(page.locator('.exp-ring-count')).toHaveText('6/20');
    await expect(page.locator('.exp-bloom-matrix')).toBeVisible();

    // Act IV -> Collection plates open mini-demo
    await page.getByRole('button', { name: /مجموعة أُلارا/ }).click();
    await expect(root).toHaveAttribute('data-act', '4');
    await page.getByRole('button', { name: /مصفوفة الإتقان/ }).click();
    await expect(page.locator('.exp-mini-matrix')).toBeVisible();

    // Act V -> Gate into login/register
    await page.getByRole('button', { name: /إلى البوابة/ }).click();
    await expect(root).toHaveAttribute('data-act', '5');
    await expect(page.getByRole('button', { name: 'ابدأ التدريس' })).toBeVisible();

    // Zero horizontal overflow
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
    expect(overflow).toBe(false);
    expect(pageErrors).toEqual([]);
  });

  test('reduced-motion activates T0 static twin and skip reveals semantic document', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/');

    const root = page.locator('.exp-root');
    await expect(root).toBeVisible({ timeout: 10000 });
    await expect(root).toHaveAttribute('data-tier', 'T0');

    // Skip to full semantic HTML document
    await page.locator('.exp-header button', { hasText: 'تخطّي' }).click();
    await expect(page.locator('.w369')).toBeVisible();
    await expect(page.locator('h1')).toBeVisible();

    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
    expect(overflow).toBe(false);
  });
});
