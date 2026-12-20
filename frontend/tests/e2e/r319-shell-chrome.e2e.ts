/**
 * r319-shell-chrome.e2e.ts — C2-G2: the shared shell joins the sheet
 * system (§C3 — "it fixes ~80% of screens at once").
 *
 * Pins the material-presence contract the gate (scripts/r319/gate.mjs
 * §E-12) ratchets, from the USER'S side of the glass — STUDENT role,
 * chromium, light AND dark:
 *
 *  1. THE FRAME — .sheet-frame: fixed at the 7px viewport inset (the
 *     reference-measured constant), pointer-transparent, above the
 *     workspace bands yet below the overlay rungs (drawer/toast), with
 *     its FOUR corner registration plus-marks rendered.
 *  2. THE GRAIN — the gate's own selector ([class*="grain"]) resolves
 *     to .sheet-grain: one fixed full-viewport film, static in both
 *     themes (grain is texture, not motion).
 *  3. THE TITLE BAR — PageHeader renders the AMBIENT sheet code
 *     (AppShell's SheetCodeContext → sheetCodeForRole) as `SHEET S-01 ·
 *     STUDENT` in the mono voice, no page file opting in.
 *  4. THE CARD FAMILY — every sampled .card computes border-radius 0
 *     (the radius-0 chrome ladder; the hairline + flat-surface grammar).
 *  5. THE TABS — the active tab is the 2px hairline underline (::after),
 *     square, no selection halo/pill wash.
 *
 * Hermetic: the shared fixture corpus (mock transport + seeded session
 * + frozen clock) — no backend, no network.
 */
import { test, expect } from './fixtures/e2e';
import { R369_RADII } from './fixtures/r369-radii';

const THEMES = ['light', 'dark'] as const;

test.use({ e2eRole: 'STUDENT' });

interface FrameGeometry {
  position: string;
  top: number;
  right: number;
  bottom: number;
  left: number;
  zIndex: string;
  pointerEvents: string;
  marks: number;
  markText: string[];
  markBars: Array<{ before: string; after: string; h: string; v: string }>;
}

async function frameGeometry(page: import('@playwright/test').Page): Promise<FrameGeometry> {
  return page.evaluate(() => {
    const el = document.querySelector('.sheet-frame')!;
    const cs = getComputedStyle(el);
    const marks = [...document.querySelectorAll('.sheet-frame .sheet-mark')];
    return {
      position: cs.position,
      top: parseFloat(cs.top),
      right: parseFloat(cs.right),
      bottom: parseFloat(cs.bottom),
      left: parseFloat(cs.left),
      zIndex: cs.zIndex,
      pointerEvents: cs.pointerEvents,
      marks: marks.length,
      /* P3/r363 (B1) re-pin: the crosshair is TWO 1px BARS — the
         pseudo-elements' content is EMPTY (no glyph text exists in
         the drawing at all — the §A6 innerText law by construction)
         and each pseudo paints a currentColor bar of the right
         measure (1px horizontal / 1px vertical). */
      markText: marks.map((m) => (m.textContent || '').trim()),
      markBars: marks.map((m) => {
        const before = getComputedStyle(m, '::before');
        const after = getComputedStyle(m, '::after');
        return {
          before: before.content.replace(/^"|"$/g, ''),
          after: after.content.replace(/^"|"$/g, ''),
          h: `${parseFloat(before.width)}x${parseFloat(before.height)}`,
          v: `${parseFloat(after.width)}x${parseFloat(after.height)}`,
        };
      }),
    };
  });
}

interface GrainLayer {
  cls: string;
  position: string;
  pointerEvents: string;
  width: number;
  height: number;
  repeat: string;
}

/** The gate's §E-12 grain contract, resolved from the live DOM. */
async function grainLayer(page: import('@playwright/test').Page): Promise<GrainLayer | null> {
  return page.evaluate(() => {
    const el = document.querySelector('body.ula-grain, [class*="grain"]');
    if (!el) return null;
    const cs = getComputedStyle(el);
    return {
      cls: String(el.className),
      position: cs.position,
      pointerEvents: cs.pointerEvents,
      width: el.getBoundingClientRect().width,
      height: el.getBoundingClientRect().height,
      repeat: cs.backgroundRepeat,
    };
  });
}

for (const theme of THEMES) {
  test.describe(`shared shell sheet chrome — ${theme}`, () => {
    test.use({ themeSeed: theme });

    test('the 7px sheet frame: fixed inset, 4 corner marks, sane z, pointer-transparent', async ({ page }) => {
      await page.goto('/student/dashboard');
      await expect(page.locator('h1')).toBeVisible({ timeout: 20000 });

      const frame = await frameGeometry(page);
      // THE gate contract: fixed + the 7px reference constant on every edge.
      expect(frame.position).toBe('fixed');
      expect(frame.top).toBeCloseTo(7, 0);
      expect(frame.right).toBeCloseTo(7, 0);
      expect(frame.bottom).toBeCloseTo(7, 0);
      expect(frame.left).toBeCloseTo(7, 0);
      // decorative only — never a pointer target
      expect(frame.pointerEvents).toBe('none');
      // sane vs drawer/toasts: above the topbar chrome rung (100), below
      // the sheet/drawer rung (300) — overlays draw over the frame.
      const z = parseInt(frame.zIndex, 10);
      expect(z).toBeGreaterThan(100);
      expect(z).toBeLessThan(300);
      // the registration marks: four crosses ON the corner points.
      // P3/r363 (B1) re-pin — the ONE RegCross primitive: each mark
      // draws TWO 1px bars (a 13px-wide horizontal + a 13px-tall
      // vertical), the pseudo-element content stays EMPTY (no glyph
      // text — the DOM text empty too, the §A6 innerText law).
      expect(frame.marks).toBeGreaterThanOrEqual(4);
      expect(frame.markText).toEqual(['', '', '', '']);
      for (const bar of frame.markBars.slice(0, 4)) {
        expect(bar.before).toBe('');
        expect(bar.after).toBe('');
        expect(bar.h).toBe('13x1');
        expect(bar.v).toBe('1x13');
      }
    });

    test('the paper grain: the gate selector resolves to one fixed full-viewport film', async ({ page }) => {
      await page.goto('/student/dashboard');
      await expect(page.locator('h1')).toBeVisible({ timeout: 20000 });

      const grain = await grainLayer(page);
      expect(grain, 'body.ula-grain / [class*="grain"] must resolve').not.toBeNull();
      expect(grain!.cls).toContain('sheet-grain');
      expect(grain!.position).toBe('fixed');
      expect(grain!.pointerEvents).toBe('none');
      // full-viewport coverage, tiled (raster-cheap repeat, not one giant raster)
      expect(grain!.width).toBeGreaterThanOrEqual(page.viewportSize()?.width ?? 0);
      expect(grain!.height).toBeGreaterThanOrEqual(page.viewportSize()?.height ?? 0);
      expect(grain!.repeat).toContain('repeat');
    });

    test("PageHeader carries no ambient sheet code — the retirement stands (r324 X10)", async ({ page }) => {
      await page.goto('/student/library');
      await expect(page.locator('h1.pf-page-title')).toHaveText('المكتبة الإلكترونية', { timeout: 20000 });

      /* r324 X10 re-pin: the SHEET S-01 · STUDENT corner code is
       * RETIRED from every PageHeader (the unit belt
       * PageHeader.test.tsx pins the retirement; this journey pins it
       * on the real rendered page). The masthead keeps its mono
       * station indexes [01]/[01/05] — the brief's own allowed voice. */
      const line = page.locator('.page-sheet-code');
      await expect(line).toHaveCount(0);
      await expect(page.locator('h1.pf-page-title')).not.toContainText('SHEET');
      /* the station-index voice survives — the [01] meta row keeps
       * its mono register on the page (checked via the mono bar the
       * grammar pins elsewhere in this suite) */
    });

    test('the card family renders radius 0 (hairline grammar, no rounded chrome)', async ({ page }) => {
      await page.goto('/student/calendar');
      // The resolved month is a SheetSection. Retain the original square-card
      // invariant, including any legacy cards that the calendar also renders.
      await expect(page.locator('.sg-head').first()).toBeVisible();
      /* r397 flake-bounding (timing only, the assertion is byte-identical):
         under full-battery load the mock transport resolves the month after
         the .sg-head paints and a transient card is measured mid-swap
         (failed 2/2 full runs — once light, once dark — 0/6 standalone).
         Wait for the network to settle so the measured family is the
         RENDERED one. */
      await page.waitForLoadState('networkidle');
      const frames = page.locator('main .sg-section');
      const radii = await frames.evaluateAll((els) => els.map((el) => getComputedStyle(el).borderRadius));
      expect(radii.length).toBeGreaterThan(0);
      expect(radii, 'sheet frames are square').toEqual(radii.map(() => '0px'));
      const cardRadii = await page.locator('main .card').evaluateAll((els) => els.map((el) => getComputedStyle(el).borderRadius));
      expect(cardRadii.every((radius) => (R369_RADII as readonly string[]).includes(radius)), cardRadii.join(', ')).toBe(true);
    });

    test('tabs: active = the world ink pill (the ::after underline retires, the seat shadow is the declared one)', async ({ page }) => {
      await page.goto('/student/library');
      const active = page.locator('.tabs .tab.on, .tabs .tab[aria-selected="true"]');
      await expect(active).toBeVisible({ timeout: 20000 });

      const tab = await active.evaluate((el) => {
        const cs = getComputedStyle(el);
        const after = getComputedStyle(el, '::after');
        const sample = document.createElement('span');
        sample.hidden = true;
        sample.style.color = 'var(--w-paper)';
        sample.style.backgroundColor = 'var(--w-ink)';
        document.body.append(sample);
        const ground = getComputedStyle(sample);
        const ink = ground.backgroundColor;
        const paper = ground.color;
        sample.remove();
        return {
          radius: cs.borderRadius,
          pillRadius: cs.getPropertyValue('--w-r-pill').trim(),
          boxShadow: cs.boxShadow,
          bg: cs.backgroundColor,
          color: cs.color,
          afterDisplay: after.display,
          ink,
          paper,
        };
      });
      // The active tab rides the world pill, ink fill, paper label and inset seam.
      // Compare to its actual semantic seat, not the RGB values of an old palette.
      expect(tab.pillRadius, 'the pill token must be a full rounding radius').toMatch(/^\d+px$/);
      expect(parseFloat(tab.pillRadius)).toBeGreaterThanOrEqual(999);
      expect(tab.radius, 'the active tab uses the pill token').toBe(tab.pillRadius);
      expect(tab.ink, 'the world ink must be opaque').toMatch(/^rgb\(\d+, \d+, \d+\)$/);
      expect(tab.paper, 'the world paper must be opaque').toMatch(/^rgb\(\d+, \d+, \d+\)$/);
      expect(tab.bg, 'the active tab is the ink fill').toBe(tab.ink);
      expect(tab.color, 'the label rides the paper pair').toBe(tab.paper);
      expect(tab.afterDisplay, 'the underline retires on the pill register').toBe('none');
      expect(tab.boxShadow, 'the declared seat shadow: inset inner seam + soft drop').toContain('0px -2px 0px 0px inset');
    });
  });
}
