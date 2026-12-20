/**
 * r353-route-transition.e2e.ts — the REAL route-transition belt.
 *
 * HISTORY — why this file exists (r351/r353): r351 shipped the
 * paper-strip route transition with two silent defects (fixed in
 * motion.css's r353 block): the strips lived on the PERSISTENT
 * `.page-transition` wrapper, so the open leg ran ONCE on shell mount
 * and never again, and `animation-fill-mode: backwards` held no end
 * state — after that single run the strips fell back to their base
 * `translateY(0)`: an opaque, full-viewport cover at `var(--bg)` on
 * the --pt-z rung. Every routed page rendered BLANK to the eye while
 * the DOM stayed perfectly healthy underneath (`pointer-events: none`
 * kept clicks landing; Playwright's box-based `toBeVisible` stayed
 * green). That is exactly why every pre-existing belt passed while a
 * human saw an empty owner console. This spec is the instrument the
 * transition never had — it refuses the DOM-presence shortcut and
 * proves ACTUAL VISUAL APPEARANCE.
 *
 * The Terminal shell keeps one keyed, opacity-only entrance. The belt
 * measures the animation on the live route node rather than requiring
 * the historical paper strips or lateral spring. It still proves real
 * starts and replays, settling, visible pixels and reachable controls.
 * Reduced-motion navigation must mount and paint without any animation
 * on the keyed route node.
 *
 * The hermetic pattern is the suite's own: real router, hooks, stores
 * and render tree against the mock transport — only the /api/v1 wire
 * is fixed.
 */
import { test, expect } from './fixtures/e2e';
import zlib from 'node:zlib';
import type { Locator, Page } from '@playwright/test';

/* ── the minimal PNG reader (Chromium screenshots: 8-bit RGB/RGBA,
      non-interlaced) — the pixel-truth instrument ─────────────────── */

interface PngImage { width: number; height: number; rgb: Uint8Array }

function decodePng(png: Buffer): PngImage {
  if (png.length < 8 || png.readUInt32BE(0) !== 0x89504e47) {
    throw new Error('r353: screenshot buffer is not a PNG');
  }
  let off = 8;
  let width = 0, height = 0, bitDepth = 0, colorType = 0, interlace = 0;
  const idat: Buffer[] = [];
  while (off + 12 <= png.length) {
    const len = png.readUInt32BE(off);
    const type = png.toString('ascii', off + 4, off + 8);
    const data = png.subarray(off + 8, off + 8 + len);
    if (type === 'IHDR') {
      width = data.readUInt32BE(0);
      height = data.readUInt32BE(4);
      bitDepth = data[8] ?? 0;
      colorType = data[9] ?? 0;
      interlace = data[12] ?? 0;
    } else if (type === 'IDAT') {
      idat.push(data);
    }
    off += 12 + len;
    if (type === 'IEND') break;
  }
  if (bitDepth !== 8 || (colorType !== 2 && colorType !== 6) || interlace !== 0) {
    throw new Error(`r353: unsupported PNG (depth=${bitDepth} color=${colorType} interlace=${interlace})`);
  }
  const bpp = colorType === 6 ? 4 : 3;
  const raw = zlib.inflateSync(Buffer.concat(idat));
  const stride = width * bpp;
  const out = new Uint8Array(width * height * 3);
  let prev = new Uint8Array(stride);
  let pos = 0;
  for (let y = 0; y < height; y++) {
    const filter = raw[pos++];
    const line = raw.subarray(pos, pos + stride);
    pos += stride;
    const cur = new Uint8Array(stride);
    for (let i = 0; i < stride; i++) {
      const x = line[i] ?? 0;
      const a = i >= bpp ? cur[i - bpp] ?? 0 : 0;
      const b = prev[i] ?? 0;
      const c = i >= bpp ? prev[i - bpp] ?? 0 : 0;
      let v: number;
      switch (filter) {
        case 0: v = x; break;
        case 1: v = (x + a) & 0xff; break;
        case 2: v = (x + b) & 0xff; break;
        case 3: v = (x + ((a + b) >> 1)) & 0xff; break;
        default: {
          const p = a + b - c;
          const pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c);
          v = (x + (pa <= pb && pa <= pc ? a : pb <= pc ? b : c)) & 0xff;
        }
      }
      cur[i] = v;
    }
    for (let px = 0; px < width; px++) {
      out[(y * width + px) * 3] = cur[px * bpp] ?? 0;
      out[(y * width + px) * 3 + 1] = cur[px * bpp + 1] ?? 0;
      out[(y * width + px) * 3 + 2] = cur[px * bpp + 2] ?? 0;
    }
    prev = cur;
  }
  return { width, height, rgb: out };
}

function bgPixelFraction(img: PngImage, bg: readonly [number, number, number], tol = 3): number {
  let n = 0;
  const total = img.rgb.length / 3;
  for (let i = 0; i < img.rgb.length; i += 3) {
    if (
      Math.abs((img.rgb[i] ?? 0) - bg[0]) <= tol
      && Math.abs((img.rgb[i + 1] ?? 0) - bg[1]) <= tol
      && Math.abs((img.rgb[i + 2] ?? 0) - bg[2]) <= tol
    ) n += 1;
  }
  return total === 0 ? 1 : n / total;
}

/* ── the in-page probes (the LIVE route leg) ──────────────────────── */

interface RouteLeg {
  found: boolean;
  starts: number;
  anims: {
    state: string;
    duration: number;
    opacities: number[];
    moves: boolean;
  }[];
}

// Count real animationstart events on each actual route node. A keyed
// remount cannot borrow the prior route's count, even on history back.
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    document.addEventListener('animationstart', (event) => {
      const target = event.target;
      if (!(target instanceof HTMLElement) || !target.matches('.page-transition-inner') || event.pseudoElement) return;
      target.dataset.routeTestStarts = String(Number(target.dataset.routeTestStarts ?? 0) + 1);
    }, true);
  });
});

async function readRouteLeg(page: Page): Promise<RouteLeg> {
  return page.evaluate(() => {
    const inner = document.querySelector<HTMLElement>('.page-transition-inner');
    if (!inner) return { found: false, starts: 0, anims: [] };
    const anims = document.getAnimations().flatMap((animation) => {
      const effect = animation.effect;
      if (!(effect instanceof KeyframeEffect) || effect.target !== inner || effect.pseudoElement) return [];
      const frames = effect.getKeyframes();
      return [{
        state: animation.playState,
        duration: Number(effect.getTiming().duration),
        opacities: frames.map((frame) => Number(frame.opacity)),
        moves: frames.some((frame) => [frame.transform, frame.translate].some((value) => value !== undefined && value !== 'none')),
      }];
    });
    return { found: true, starts: Number(inner.dataset.routeTestStarts ?? 0), anims };
  });
}

async function waitForRouteLeg(page: Page, deadline = 6_000): Promise<void> {
  await expect
    .poll(async () => (await readRouteLeg(page)).anims.length, {
      timeout: deadline,
      message: 'the current route must run exactly one entrance',
    })
    .toBe(1);
  const { anims, starts } = await readRouteLeg(page);
  expect(anims).toHaveLength(1);
  expect(starts, 'the current node must not restart its entrance').toBeLessThanOrEqual(1);
  const [leg] = anims;
  expect(['running', 'finished']).toContain(leg!.state);
  expect(leg!.duration).toBeGreaterThan(0);
  expect(leg!.duration).toBeLessThanOrEqual(350);
  expect(leg!.opacities[0]).toBeGreaterThan(0);
  expect(leg!.opacities[0]).toBeLessThan(1);
  expect(leg!.opacities.at(-1)).toBe(1);
  expect(leg!.moves, 'route content must not move under the pointer or focus').toBe(false);
}

/** The observed leg has to settle, and must not start a second time. */
async function waitForRouteSettled(page: Page): Promise<void> {
  await expect
    .poll(async () => {
      const leg = await readRouteLeg(page);
      return leg.starts <= 1 && leg.anims.length === 1 && leg.anims[0]?.state === 'finished';
    }, {
      timeout: 8_000,
      message: 'the current route entrance must finish exactly once',
    })
    .toBe(true);
}

/** THE rest assertion: the keyed node is back at its base state —
 *  opacity 1, identity transform — nothing veils the page. */
async function assertInnerAtRest(page: Page): Promise<void> {
  await expect
    .poll(async () => page.evaluate(() => {
      const inner = document.querySelector('.page-transition-inner');
      if (!inner) return false;
      const cs = getComputedStyle(inner);
      if (cs.opacity !== '1') return false;
      const t = cs.transform;
      if (t === 'none') return true;
      const m = /matrix\(([^)]+)\)/.exec(t);
      if (!m || !m[1]) return false;
      const parts = m[1].split(',').map((s) => parseFloat(s.trim()));
      return parts.length === 6
        && Math.abs((parts[0] ?? 0) - 1) < 0.01
        && Math.abs(parts[1] ?? 0) < 0.01
        && Math.abs(parts[2] ?? 0) < 0.01
        && Math.abs((parts[3] ?? 0) - 1) < 0.01
        && Math.abs(parts[4] ?? 0) < 0.01
        && Math.abs(parts[5] ?? 0) < 0.01;
    }), {
      timeout: 6_000,
      message: 'r412: the keyed node never came to rest at its base state (opacity 1 + identity transform)',
    })
    .toBe(true);
}

/** The pixel-truth: decode the content-region screenshot and compare
 *  its --bg fraction against the same clip under a --bg probe (the
 *  pixel-true image of the r351 blank page). */
async function assertContentPainted(page: Page, label: string): Promise<void> {
  const clip = await page.evaluate(() => {
    const r = document.querySelector('.content')!.getBoundingClientRect();
    return { x: Math.max(0, r.left), y: Math.max(0, r.top), width: Math.min(r.width, window.innerWidth - Math.max(0, r.left)), height: Math.min(r.height, window.innerHeight - Math.max(0, r.top)) };
  });
  expect(clip.width, `${label}: the content region has a clip width`).toBeGreaterThan(200);
  expect(clip.height, `${label}: the content region has a clip height`).toBeGreaterThan(200);

  await page.evaluate(() => document.fonts.ready);

  // The working canvas leaves intentional space between bands.
  // Sample the actual routed heading's text bounds as well as the full
  // content bytes, without lowering the per-pixel visibility threshold.
  const routedHeading = page.locator('main h1');
  await expect(routedHeading).toBeVisible();
  await expect(routedHeading).toHaveText(/\S/);
  const measureHeading = () => routedHeading.evaluate((el) => {
    const range = document.createRange();
    range.selectNodeContents(el);
    const box = range.getBoundingClientRect();
    // Measure the central glyph band, not font metrics above/below it.
    return { x: box.left, y: box.top + box.height * .1, width: box.width, height: box.height * .8 };
  });
  // A lazy route can swap out a heading mirror after the shell has
  // finished animating. Keep the same crop floors, but use the resolved
  // text rather than sampling a zero-width skeleton in that handoff.
  await expect.poll(async () => {
    const box = await measureHeading();
    return box.width > 80 && box.height > 20;
  }, { message: `${label}: the routed heading must paint a measurable glyph band` }).toBe(true);
  const heading = await measureHeading();
  expect(heading.width).toBeGreaterThan(80);
  expect(heading.height).toBeGreaterThan(20);
  const painted = await page.screenshot({ clip });
  const paintedHeading = await page.screenshot({ clip: heading });
  const bg = await page.evaluate(() => {
    const v = getComputedStyle(document.documentElement).getPropertyValue('--bg').trim();
    const expanded = v.replace(/^#([0-9a-f])([0-9a-f])([0-9a-f])$/i, '#$1$1$2$2$3$3');
    const m = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(expanded);
    if (!m || !m[1] || !m[2] || !m[3]) throw new Error(`r353: unparsable --bg token: ${v}`);
    const rgb: [number, number, number] = [parseInt(m[1], 16), parseInt(m[2], 16), parseInt(m[3], 16)];
    return rgb;
  });

  // The blank reference: a --bg overlay on the exact same clip.
  await page.evaluate(() => {
    const v = getComputedStyle(document.documentElement).getPropertyValue('--bg').trim();
    const r = document.querySelector('.content')!.getBoundingClientRect();
    const d = document.createElement('div');
    d.id = 'r353-blank-probe';
    d.style.cssText = `position:fixed;left:${r.left}px;top:${r.top}px;width:${r.width}px;height:${r.height}px;background:${v};z-index:2147483647;pointer-events:none;`;
    document.body.appendChild(d);
  });
  const blank = await page.screenshot({ clip });
  const blankHeading = await page.screenshot({ clip: heading });
  await page.evaluate(() => document.getElementById('r353-blank-probe')?.remove());

  const paintedFraction = bgPixelFraction(decodePng(paintedHeading), bg);
  const blankFraction = bgPixelFraction(decodePng(blankHeading), bg);

  // The probe really images the blank defect (a sanity gate on the
  // instrument itself: an opaque --bg cover must be ~100% --bg).
  expect(blankFraction, `${label}: the blank probe must be ≈100% --bg (got ${blankFraction})`).toBeGreaterThan(0.97);
  // The rendered page must be decisively non-blank in the SAME clip.
  expect(paintedFraction, `${label}: content painted (non-bg pixel fraction ${(1 - paintedFraction).toFixed(3)} — the r351 defect renders ≥0.99)`).toBeLessThan(0.85);
  // And the bytes differ outright.
  expect(painted.equals(blank), `${label}: the painted screenshot must differ from the blank probe`).toBe(false);
}

/** One full navigation cycle: the leg is observed on the keyed node →
 *  finished → the node rests at base state → h1 present → content
 *  pixel-painted. */
async function assertNavigationTransition(page: Page, label: string, liveControl: Locator): Promise<void> {
  await waitForRouteLeg(page);
  await waitForRouteSettled(page);
  await assertInnerAtRest(page);
  await expect(page.locator('main h1'), `${label}: the page carries its one h1`).toBeVisible();
  await expect(liveControl).toBeVisible();
  await assertContentPainted(page, label);
  // A settled, visible route must accept a pointer at a real control.
  // A trial checks the hit target without opening a new panel or route.
  await liveControl.click({ trial: true });
}

async function settleDashboard(page: Page): Promise<void> {
  await page.locator('.content .skeleton, .content [aria-busy="true"]')
    .first()
    .waitFor({ state: 'detached', timeout: 20_000 })
    .catch(() => {});
  await page.waitForTimeout(250);
}

async function sidebarLink(page: Page, href: string): Promise<Locator> {
  const link = page.locator(`.sidebar a[href="${href}"]`);
  await expect(link, `the sidebar link ${href} exists for the journey`).toBeVisible();
  return link;
}

/* ═══ 1 — the OWNER console (the reported victim): load, internal
        navigation, and back/forward all replay + all reveal ═════════ */

test.describe('r353 route transition — the OWNER console', () => {
  test.use({ e2eRole: 'OWNER', viewport: { width: 1280, height: 800 } });

  test('first load: the route leg runs once and the dashboard is PIXEL-visible after the transition', async ({ page }) => {
    await page.goto('/owner/dashboard');
    await settleDashboard(page);
    await assertNavigationTransition(page, 'OWNER first load', page.locator('.content a[href="/owner/realtime"]'));
    await expect(page).toHaveURL(/\/owner\/dashboard/);
  });

  test('internal navigation: the leg REPLAYS on the new keyed node and the activity page is PIXEL-visible', async ({ page }) => {
    await page.goto('/owner/dashboard');
    await settleDashboard(page);
    // Baseline: the dashboard's leg settles before we navigate.
    await waitForRouteLeg(page);
    await waitForRouteSettled(page);
    await assertInnerAtRest(page);

    await (await sidebarLink(page, '/owner/activity')).click();
    await expect(page).toHaveURL(/\/owner\/activity/);
    await assertNavigationTransition(page, 'OWNER internal nav → /owner/activity', page.getByRole('tab', { name: 'محتوى' }));
  });

  test('back navigation: the leg REPLAYS on history back and the dashboard is PIXEL-visible', async ({ page }) => {
    await page.goto('/owner/dashboard');
    await settleDashboard(page);
    await waitForRouteLeg(page);
    await waitForRouteSettled(page);
    await assertInnerAtRest(page);

    await (await sidebarLink(page, '/owner/activity')).click();
    await expect(page).toHaveURL(/\/owner\/activity/);
    await waitForRouteLeg(page);
    await waitForRouteSettled(page);
    await assertInnerAtRest(page);

    await page.goBack();
    await expect(page).toHaveURL(/\/owner\/dashboard/);
    await settleDashboard(page);
    await assertNavigationTransition(page, 'OWNER back → /owner/dashboard', page.locator('.content a[href="/owner/realtime"]'));

    await page.goForward();
    await expect(page).toHaveURL(/\/owner\/activity/);
    await assertNavigationTransition(page, 'OWNER forward → /owner/activity', page.getByRole('tab', { name: 'محتوى' }));
  });
});

/* ═══ 2 — breadth: the STUDENT surface rides the same law ══════════ */

test.describe('r353 route transition — the STUDENT surface', () => {
  test.use({ e2eRole: 'STUDENT', viewport: { width: 1280, height: 800 } });

  test('internal navigation from the dashboard to the schedule replays and reveals', async ({ page }) => {
    await page.goto('/student/dashboard');
    await settleDashboard(page);
    await waitForRouteLeg(page);
    await waitForRouteSettled(page);
    await assertInnerAtRest(page);

    await (await sidebarLink(page, '/student/schedule')).click();
    await expect(page).toHaveURL(/\/student\/schedule/);
    await assertNavigationTransition(page, 'STUDENT internal nav → /student/schedule', page.locator('.content a[href="/student/calendar"]'));
  });
});

/* ═══ 3 — reduced motion: the still twin kills the leg, content
        immediately pixel-visible ═══════════════════════════════════ */

test.describe('r353 route transition — reduced motion', () => {
  test.use({ e2eRole: 'OWNER', reducedMotion: 'reduce', viewport: { width: 1280, height: 800 } });

  test('no route animation ever runs and the dashboard is PIXEL-visible', async ({ page }) => {
    await page.goto('/owner/dashboard');
    await settleDashboard(page);

    for (const route of ['/owner/dashboard', '/owner/activity']) {
      await expect(page).toHaveURL(new RegExp(`${route}$`));
      await expect(page.locator('main h1')).toBeVisible();
      expect(await readRouteLeg(page)).toEqual({ found: true, starts: 0, anims: [] });
      await assertInnerAtRest(page);
      await assertContentPainted(page, `OWNER reduced-motion ${route}`);
      expect(await readRouteLeg(page)).toEqual({ found: true, starts: 0, anims: [] });
      if (route === '/owner/dashboard') {
        await page.locator('.content a[href="/owner/realtime"]').click({ trial: true });
        await (await sidebarLink(page, '/owner/activity')).click();
      } else {
        await page.getByRole('tab', { name: 'محتوى' }).click({ trial: true });
      }
    }
  });
});
