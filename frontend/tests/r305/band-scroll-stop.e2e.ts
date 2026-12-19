/**
 * band-scroll-stop.e2e.ts — the landing's scroll grammar (r416 re-key).
 *
 * The r369 landing (eight `#story…#roles` bands, each a tall track with
 * a pinned .w369-band-stage) was replaced by the world landing (w2):
 * sections `#top #product #pillars #journey #institutions #faq`, and
 * ONE pinned scene — the #journey story (`.w2-story-pin` sticky, with
 * `.w2-story-tabs` riding it). The r369 anchors stopped existing, so
 * every assertion here waited on a selector no user can reach and the
 * suite timed out (30 tests, shard 1).
 *
 * The contract that survives, re-keyed to the live DOM:
 *   - every landing section anchor is present and has real height;
 *   - #journey's story stage actually STOPS the scroll (native sticky,
 *     no scroll-snap, no wheel handling) for a real stretch;
 *   - wheel moves are exact (no hijack) at desktop;
 *   - reduced motion flows normally (no pinned runway);
 *   - no horizontal overflow at either width.
 */
import { test, expect } from './fixtures/qa';

/** The live world landing's section anchors (order = reading order). */
const SECTIONS = ['top', 'product', 'pillars', 'journey', 'institutions', 'faq'] as const;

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
        await page.waitForSelector('h1.w2-hero-title');
        /* r451b: the WorldLanding sections mount lazily (the r447 split
           resolved them through Suspense AFTER the hero paints) — under
           runner load the section can trail the hero wait, and the
           immediate getElementById raced it to null (CI reds with
           different victims per run: #product on main, #journey /
           #institutions here). Wait for the anchor to ATTACH, then
           measure — the assertion strength is unchanged. */
        await page.waitForSelector(`#${id}`, { state: 'attached', timeout: 15_000 });
        const box = await page.evaluate((sid) => {
          const el = document.getElementById(sid);
          if (!el) return null;
          const r = el.getBoundingClientRect();
          return { h: Math.round(r.height), w: Math.round(r.width) };
        }, id);
        expect(box, `#${id} must exist on the live landing`).not.toBeNull();
        expect(box!.h, `#${id} band height`).toBeGreaterThanOrEqual(200);
        expect(box!.w, `#${id} band width`).toBeLessThanOrEqual(vp.width);
      });
    }

    test('#journey story stage pins for a real stretch of scroll', async ({ page }) => {
      await page.goto('/');
      await page.waitForSelector('#journey .w2-story-pin');
      await page.evaluate(() => document.fonts.ready);
      if (vp.width <= 960) {
        /* the ≤960 contract (public-story.css §6): the scene rests in its
           clean end state — a static stack, never a pinned phone runway. */
        const pos = await page.evaluate(
          () => getComputedStyle(document.querySelector('#journey .w2-story-pin')!).position,
        );
        expect(pos, 'phones read the story as a flow, not a pin').not.toBe('sticky');
        return;
      }
      const { pinned, vh } = await pinnedPx(page, 'journey', '.w2-story-pin');
      expect(pinned, `journey pinned ${pinned}px of ${vh}px viewport`).toBeGreaterThanOrEqual(Math.round(vh * 0.3));
    });

    test('native scroll: no scroll-snap, wheel moves are exact, no overflow', async ({ page }) => {
      await page.goto('/');
      await page.waitForSelector('h1.w2-hero-title');
      /* r427 re-pin: the A4 phone landing ships a deliberate band snap
         (≤768px: html scroll-snap-type y proximity + 76px scroll
         padding, section-align start; desktop stays native, and the RM
         twin opts out entirely — landing-phone-r424.css). The r305 law
         the belt still enforces: BODY never snaps and nothing
         overflows. */
      const snap = await page.evaluate(() => [
        getComputedStyle(document.documentElement).scrollSnapType,
        getComputedStyle(document.body).scrollSnapType,
      ]);
      if (vp.width <= 768) {
        expect(snap[0]).toBe('y'); /* computed style resolves the shorthand */
      } else {
        expect(snap[0]).toBe('none');
      }
      expect(snap[1]).toBe('none');
      if (vp.width >= 1024) {
        /* the splash layer owns the viewport for a moment — a wheel sent
         * under it is (correctly) not a page scroll. r451b re-key to the
         * LIVE lifecycle: since r447 W7 the exited splash keeps a
         * zero-impact seat in the DOM (CLS) — it turns aria-hidden with
         * opacity 0 + pointer-events none and NEVER detaches, so the old
         * detached wait could only expire (main's and this branch's CI
         * both red). The aria-hidden seat IS the post-exit state. */
        await page
          .locator('[data-fullscreen-layer="splash"][aria-hidden="true"]')
          .waitFor({ state: 'attached', timeout: 15_000 });
        await page.waitForTimeout(400);
        await page.mouse.move(vp.width / 2, vp.height / 2);
        const y0 = await page.evaluate(() => scrollY);
        await page.mouse.wheel(0, 300);
        await page.waitForTimeout(900);
        expect(Math.abs((await page.evaluate(() => scrollY)) - (y0 + 300))).toBeLessThanOrEqual(1);
      }
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    });

    test('reduced motion: the journey flows normally (no pinned runway)', async ({ page }) => {
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await page.goto('/');
      await page.waitForSelector('#journey .w2-story-pin');
      const pos = await page.evaluate(() => getComputedStyle(document.querySelector('#journey .w2-story-pin')!).position);
      expect(pos).not.toBe('sticky');
    });
  });
}
