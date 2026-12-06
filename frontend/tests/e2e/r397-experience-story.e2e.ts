import { expect, test, type Page } from '@playwright/test';

/** B-lane story contract (live shell): narrative order via the T0 twin
 * panel, Act II role rotation, static twin a11y (alt, figcaptions, live
 * regions, keyboard station picker, CLS). The full 24-figure strip is
 * pinned by unit tests (experience-art-twin, experience-art-story). */
test.describe('r397 — Two Desks story (الطاولتان)', () => {
  async function toT0(page: Page) {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/?seed=397&t=1.2');
    await page.locator('.exp-root').waitFor({ timeout: 10000 });
    await expect(page.locator('.exp-root')).toHaveAttribute('data-tier', 'T0');
  }

  test('T0 twin panel follows the story in RTL order (beat per act)', async ({ page }) => {
    await toT0(page);

    // Act 0 flagship: the ink drop
    const figure = page.locator('.exp-twin-figure');
    await expect(figure).toHaveCount(1);
    await expect(page.locator('.exp-twin-title').first()).toContainText('نقطة حبر على ورق');
    const plate = page.locator('.exp-twin-plate');
    await expect(plate).toHaveAttribute('role', 'img');
    expect((await plate.getAttribute('aria-label'))?.trim().length).toBeGreaterThan(0);
    await expect(page.locator('.exp-twin-figure figcaption')).toContainText('كل حكاية تبدأ بنقطة');

    // Advance to Act I → panel follows the story (H1 chaos)
    await page.getByRole('button', { name: 'لا' }).click();
    await page.locator('.exp-hold-btn').click();
    await expect(page.locator('.exp-twin-title').first()).toContainText('أوراق بلا خريطة');
    await expect(page.locator('.exp-twin-figure figcaption')).toContainText('مسار الإتقان');
    await expect(page.locator('.exp-twin-figure figcaption')).not.toContainText('نموذج توضيحي');

    // No horizontal overflow, CLS within budget
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
    expect(overflow).toBe(false);
    const cls = await page.evaluate(
      () =>
        new Promise<number>((resolve) => {
          let total = 0;
          new PerformanceObserver((list) => {
            for (const e of list.getEntries()) {
              const shift = e as { hadRecentInput?: boolean; value?: number };
              if (!shift.hadRecentInput) total += shift.value ?? 0;
            }
          }).observe({ type: 'layout-shift', buffered: true });
          setTimeout(() => resolve(+total.toFixed(4)), 1500);
        }),
    );
    expect(cls).toBeLessThanOrEqual(0.1);
  });

  test('T0 Act III station picker: Enter seals, arrows move in RTL, Backspace lifts', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/?seed=397&t=1.2');
    await page.locator('.exp-root').waitFor({ timeout: 10000 });
    await expect(page.locator('.exp-root')).toHaveAttribute('data-tier', 'T0');

    // Walk to Act III
    await page.getByRole('button', { name: 'لا' }).click();
    await page.locator('.exp-hold-btn').click();
    await page.locator('.exp-hold-btn').click();
    await expect(page.locator('.exp-root')).toHaveAttribute('data-act', '2');
    await page.getByRole('button', { name: /أستاذ/ }).click();
    await page.getByRole('button', { name: /ارسم مسارك/ }).click();
    await expect(page.locator('.exp-root')).toHaveAttribute('data-act', '3');

    const picker = page.locator('.exp-twin-picker');
    await expect(picker).toHaveCount(1);
    await picker.scrollIntoViewIfNeeded();

    const stations = page.locator('.exp-twin-station');
    await expect(stations).toHaveCount(20);
    const status = page.locator('.exp-twin-picker-status');
    await expect(status).toContainText('لم تُرسم');

    await stations.first().focus();
    await page.keyboard.press('Enter');
    await expect(stations.first()).toHaveAttribute('aria-pressed', 'true');
    await expect(status).toContainText('خُتمت');

    await page.keyboard.press('ArrowLeft');
    await expect(page.locator(':focus')).toHaveAttribute('data-station', '1');

    await page.keyboard.press('Backspace');
    await expect(stations.first()).toHaveAttribute('aria-pressed', 'false');
  });

  test('Act II rotates the three roles (engine path)', async ({ page }) => {
    const pageErrors: string[] = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/?seed=397&t=1.2');

    await page.locator('.exp-root').waitFor({ timeout: 10000 });
    await page.getByRole('button', { name: 'لا' }).click();
    await page.locator('.exp-hold-btn').click();
    await page.locator('.exp-hold-btn').click();
    await expect(page.locator('.exp-root')).toHaveAttribute('data-act', '2');

    await page.getByRole('button', { name: /مؤسسة/ }).click();
    await expect(page.locator('.exp-root')).toHaveAttribute('data-act', '2');
    await page.getByRole('button', { name: /ارسم مسارك/ }).click();
    await expect(page.locator('.exp-root')).toHaveAttribute('data-act', '3');
    expect(pageErrors).toEqual([]);
  });
});
