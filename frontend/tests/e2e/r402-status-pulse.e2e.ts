/**
 * r402 — the owner console's status pulse, in a real browser.
 *
 * The unit belt (tests/unit/r402-status-pulse.test.ts) pins the stylesheet
 * contract and the markup-derived state. This belt proves the same contract
 * on the running app, where computed styles decide:
 *
 *   · LIVE      → the dot runs `ulara-heartbeat`, its ring runs
 *                 `ulara-pulse-ring`;
 *   · DEGRADED  → both layers are FROZEN (`animation-name: none`) — a
 *                 failure must never fake life;
 *   · RM        → both layers are silent under prefers-reduced-motion.
 *
 * Pending is the third terminal state; its DOM/CSS contract is pinned in the
 * unit belt because the hermetic transport has no per-route delay, and a
 * timing race in the browser would be a flaky assertion, not a proof.
 */
import { test, expect } from './fixtures/e2e';

type Layer = { name: string; state: string };

/** Read the computed animation of the dot and its ring. */
async function readLayers(page: import('@playwright/test').Page): Promise<{ dot: Layer; ring: Layer }> {
  return page.evaluate(() => {
    const el = document.querySelector('.owner-live-status .owner-live-pulse') as HTMLElement | null;
    if (!el) throw new Error('the live-status pulse is not rendered');
    const dot = getComputedStyle(el);
    const ring = getComputedStyle(el, '::after');
    return {
      dot: { name: dot.animationName, state: dot.animationPlayState },
      ring: { name: ring.animationName, state: ring.animationPlayState },
    };
  });
}

test.describe('r402 · the owner status pulse is honest', () => {
  test.use({ e2eRole: 'OWNER', viewport: { width: 1280, height: 900 } });

  test('a live status pulses: the dot and its ring both animate', async ({ page }) => {
    await page.goto('/owner/dashboard');
    const band = page.locator('.owner-live-status').first();
    await expect(band).toBeVisible({ timeout: 30_000 });
    await expect(band).not.toHaveClass(/is-pending|is-degraded/);

    const layers = await readLayers(page);
    expect(layers.dot.name).toBe('ulara-heartbeat');
    expect(layers.ring.name).toBe('ulara-pulse-ring');
    expect(layers.dot.state).toBe('running');
  });
});

test.describe('r402 · a failed status freezes the pulse', () => {
  test.use({
    e2eRole: 'OWNER',
    viewport: { width: 1280, height: 900 },
    apiOverrides: [
      { method: 'GET', path: '/owner/alerts', status: 500, json: { error: { code: 'INTERNAL_SERVER_ERROR', message: 'تعذّر جلب حالة التنبيهات' } } },
    ],
  });

  test('the degraded band stops both layers (never a fake life)', async ({ page }) => {
    await page.goto('/owner/dashboard');
    const band = page.locator('.owner-live-status.is-degraded').first();
    await expect(band).toBeVisible({ timeout: 30_000 });

    const layers = await readLayers(page);
    expect(layers.dot.name).toBe('none');
    expect(layers.ring.name).toBe('none');
  });
});

test.describe('r402 · reduced motion gets a still dot', () => {
  test.use({ e2eRole: 'OWNER', viewport: { width: 1280, height: 900 }, reducedMotion: 'reduce' });

  test('the live band renders with no animation at all', async ({ page }) => {
    await page.goto('/owner/dashboard');
    await expect(page.locator('.owner-live-status').first()).toBeVisible({ timeout: 30_000 });

    const layers = await readLayers(page);
    expect(layers.dot.name).toBe('none');
    expect(layers.ring.name).toBe('none');
    /* the global motion belt also zeroes the duration — either seat holds */
    const duration = await page.evaluate(() => {
      const el = document.querySelector('.owner-live-status .owner-live-pulse') as HTMLElement;
      return getComputedStyle(el).animationDuration;
    });
    expect(duration).toMatch(/^0(\.0*1)?m?s$/);
  });
});
