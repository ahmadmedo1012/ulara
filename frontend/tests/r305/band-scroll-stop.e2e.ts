/** The live Terminal landing keeps native scrolling, sticky hero beats and a static reduced-motion alternative. */
import { test, expect } from './fixtures/qa';

/** The live world landing's section anchors (order = reading order). */
const SECTIONS = ['hero', 'product', 'pillars', 'institutions', 'journey', 'faq'] as const;

async function pinnedPx(page: import('@playwright/test').Page, sectionSel: string, stageSel: string) {
  return page.evaluate(async ({ sectionSel, stageSel }) => {
    const norm = /^[.#]/.test(sectionSel) ? sectionSel : `#${sectionSel}`;
    const el = (norm.startsWith('#') ? document.getElementById(norm.slice(1)) : document.querySelector(norm)) as HTMLElement;
    const stage = el.querySelector(stageSel) as HTMLElement;
    const inset = parseFloat(getComputedStyle(stage).insetBlockStart || '0') || 0;
    const top0 = el.getBoundingClientRect().top + scrollY;
    let pinned = 0;
    for (let y = Math.max(0, top0 - innerHeight); y < top0 + el.offsetHeight; y += 20) {
      scrollTo({ top: y, behavior: 'instant' });
      await new Promise((r) => setTimeout(r, 8));
      if (Math.abs(stage.getBoundingClientRect().top - inset) <= 2) pinned += 20;
    }
    return { pinned, vh: innerHeight };
  }, { sectionSel, stageSel });
}

for (const vp of [{ name: '1440x900', width: 1440, height: 900 }, { name: '390x844', width: 390, height: 844 }]) {
  test.describe(`landing scroll grammar ${vp.name}`, () => {
    test.use({ viewport: { width: vp.width, height: vp.height } });

    for (const id of SECTIONS) {
      test(`#${id} section is present and lays out a real band`, async ({ page }) => {
        await page.goto('/');
        // The hero is eager; the following sections resolve their lazy chunks independently.
        const section = page.locator(`#${id}`);
        await expect(section, `#${id} must exist on the live landing`).toBeAttached();
        const box = await section.evaluate((el) => {
          const r = el.getBoundingClientRect();
          return { h: Math.round(r.height), w: Math.round(r.width) };
        });
        expect(box.h, `#${id} band height`).toBeGreaterThanOrEqual(200);
        expect(box.w, `#${id} band width`).toBeLessThanOrEqual(vp.width);
      });
    }

    test('the hero stage pins for a real stretch of scroll', async ({ page }) => {
      await page.goto('/');
      await page.waitForSelector('#hero [data-terminal-scene]');
      await page.evaluate(() => document.fonts.ready);
      const { pinned, vh } = await pinnedPx(page, 'hero', '[data-terminal-scene]');
      expect(pinned, `hero pinned ${pinned}px of ${vh}px viewport`).toBeGreaterThanOrEqual(Math.round(vh * 0.3));
    });

    test('native scroll: no scroll-snap, wheel moves are exact, no overflow', async ({ page }) => {
      await page.goto('/');
      await page.waitForSelector('[data-terminal-hero-title]');
      const snap = await page.evaluate(() => [
        getComputedStyle(document.documentElement).scrollSnapType,
        getComputedStyle(document.body).scrollSnapType,
      ]);
      expect(snap[0]).toBe('none');
      expect(snap[1]).toBe('none');
      if (vp.width >= 1024) {
        /* The exit leaves a transparent splash seat mounted. Wait for the
         * actual wheel target to stop landing on it, not for DOM removal. */
        await expect.poll(() => page.evaluate(() => Boolean(
          document.elementFromPoint(innerWidth / 2, innerHeight / 2)
            ?.closest('[data-fullscreen-layer="splash"]'),
        )), { timeout: 8_000, message: 'The splash no longer intercepts input at the wheel target' }).toBe(false);
        await page.waitForTimeout(400);
        await page.mouse.move(vp.width / 2, vp.height / 2);
        const y0 = await page.evaluate(() => scrollY);
        await page.mouse.wheel(0, 300);
        await page.waitForTimeout(900);
        expect(Math.abs((await page.evaluate(() => scrollY)) - (y0 + 300))).toBeLessThanOrEqual(1);
      }
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    });

    test('reduced motion: the hero has no pinned runway', async ({ page }) => {
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await page.goto('/');
      await page.waitForSelector('#hero [data-terminal-scene]');
      const pos = await page.evaluate(() => getComputedStyle(document.querySelector('#hero [data-terminal-scene]')!).position);
      expect(pos).not.toBe('sticky');
    });
  });
}
