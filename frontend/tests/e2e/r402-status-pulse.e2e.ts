/**
 * r402 — the owner console's status pulse, in a real browser.
 *
 * The unit belt (tests/unit/r402-status-pulse.test.ts) pins the stylesheet
 * contract and the markup-derived state. This belt proves the same contract
 * on the running app, where computed styles decide:
 *
 *   · LIVE      → an authoritative open-alert count, including zero, runs
 *                 `ulara-heartbeat` on the dot and `ulara-pulse-ring` on the ring;
 *   · UNKNOWN   → a legacy alert preview with no global total is still;
 *   · DEGRADED  → both layers are FROZEN (`animation-name: none`) — a
 *                 failure must never fake life;
 *   · RM        → both layers are silent under prefers-reduced-motion;
 *   · PENDING   → both layers are FROZEN while the page's data is still in
 *                 flight, and the settled live band RESUMES them.
 *
 * Pending is deterministic, not timed: the spec holds /owner/stats behind a
 * gate it releases itself (a page-level route that awaits the test), so the
 * pending frame cannot slip between the assertion and the read. No sleeps,
 * no retries, no timing margin.
 */
import { test, expect } from './fixtures/e2e';
import { OWNER_ALERTS } from './fixtures/api-fixtures';

const routineAlerts = {
  method: 'GET', path: '/owner/alerts',
  json: { data: OWNER_ALERTS, meta: { total: 2, critical: 0, warning: 1 } },
};
const zeroAlerts = {
  method: 'GET', path: '/owner/alerts',
  json: { data: [], meta: { total: 0, critical: 0, warning: 0 } },
};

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
  test.use({ e2eRole: 'OWNER', viewport: { width: 1280, height: 900 }, apiOverrides: [routineAlerts] });

  test('a live status pulses: the dot and its ring both animate', async ({ page }) => {
    await page.goto('/owner/dashboard');
    const band = page.locator('.owner-live-status').first();
    await expect(band).toBeVisible({ timeout: 30_000 });
    await expect(band).toContainText('التنبيهات المفتوحة: 2');
    await expect(band).not.toHaveClass(/is-pending|is-degraded|has-alerts/);

    const layers = await readLayers(page);
    expect(layers.dot.name).toBe('ulara-heartbeat');
    expect(layers.ring.name).toBe('ulara-pulse-ring');
    expect(layers.dot.state).toBe('running');
  });
});

test.describe('r402 · an unknown total does not impersonate a live count', () => {
  test.use({ e2eRole: 'OWNER', viewport: { width: 1280, height: 900 } });

  test('a legacy preview stays still after it loads', async ({ page }) => {
    await page.goto('/owner/dashboard');
    const band = page.locator('.owner-live-status');
    await expect(band).toContainText('التنبيهات في القائمة المعروضة: 2. الإجمالي غير متاح');
    const layers = await readLayers(page);
    expect(layers.dot.name).toBe('none');
    expect(layers.ring.name).toBe('none');
  });
});

test.describe('r402 · a confirmed zero is a live count, not a health verdict', () => {
  test.use({ e2eRole: 'OWNER', viewport: { width: 1280, height: 900 }, apiOverrides: [zeroAlerts] });

  test('a confirmed zero pulses and only states that no alerts are open', async ({ page }) => {
    await page.goto('/owner/dashboard');
    const band = page.locator('.owner-live-status');
    await expect(band).toContainText('لا توجد تنبيهات مفتوحة');
    await expect(band).not.toContainText('النظام يعمل بشكل طبيعي');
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

test.describe('r402 · a pending status holds the pulse still', () => {
  test.use({ e2eRole: 'OWNER', viewport: { width: 1280, height: 900 }, apiOverrides: [routineAlerts] });

  test('pending freezes both layers; the settled band resumes them', async ({ page }) => {
    /* The gate: the page's stats call waits until THIS test releases it, so
       the pending band cannot resolve under the assertion. page.route runs
       before the context's mock transport; fallback() hands the request to
       it once released. */
    let release!: () => void;
    const gate = new Promise<void>((resolve) => { release = resolve; });
    await page.route('**/*owner/stats*', async (route) => {
      await gate;
      await route.fallback();
    });

    await page.goto('/owner/dashboard');
    const pendingBand = page.locator('.owner-live-status.is-pending').first();
    await expect(pendingBand).toBeVisible({ timeout: 30_000 });

    const pendingLayers = await readLayers(page);
    expect(pendingLayers.dot.name).toBe('none');
    expect(pendingLayers.ring.name).toBe('none');

    /* release the transport; the band must settle into its live state */
    release();
    await expect(page.locator('.owner-live-status.is-pending')).toHaveCount(0, { timeout: 30_000 });
    await expect(page.locator('.owner-live-status')).toContainText('التنبيهات المفتوحة: 2');

    const settled = await readLayers(page);
    expect(settled.dot.name).toBe('ulara-heartbeat');
    expect(settled.ring.name).toBe('ulara-pulse-ring');
    expect(settled.dot.state).toBe('running');
  });
});

test.describe('r402 · reduced motion gets a still dot', () => {
  test.use({ e2eRole: 'OWNER', viewport: { width: 1280, height: 900 }, reducedMotion: 'reduce', apiOverrides: [routineAlerts] });

  test('the live band renders with no animation at all', async ({ page }) => {
    await page.goto('/owner/dashboard');
    await expect(page.locator('.owner-live-status').first()).toContainText('التنبيهات المفتوحة: 2', { timeout: 30_000 });

    const layers = await readLayers(page);
    expect(layers.dot.name).toBe('none');
    expect(layers.ring.name).toBe('none');
    /* the global motion belt also zeroes the duration — either seat holds.
       r416: the belt is the contract's 0.01ms floor, and Chromium
       serializes that as «1e-05s», so compare NUMERICALLY (same bound:
       0.01ms) instead of pinning a unit string. */
    const duration = await page.evaluate(() => {
      const el = document.querySelector('.owner-live-status .owner-live-pulse') as HTMLElement;
      return getComputedStyle(el).animationDuration;
    });
    const ms = duration.trim().endsWith('ms')
      ? parseFloat(duration)
      : parseFloat(duration) * 1000;
    expect(Number.isFinite(ms), `animationDuration «${duration}» must parse`).toBe(true);
    expect(ms).toBeLessThanOrEqual(0.02);
  });
});
