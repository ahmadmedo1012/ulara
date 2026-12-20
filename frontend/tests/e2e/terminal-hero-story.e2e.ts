import { test, expect } from './fixtures/e2e';
import type { Locator } from '@playwright/test';

// Sample the actual canvas output, not just the title or animation clock.
async function signature(canvas: Locator) {
  return await canvas.evaluate((element: HTMLCanvasElement) => {
    const ctx = element.getContext('2d');
    if (!ctx) return '';
    const pixel = ctx.getImageData(0, 0, element.width, element.height).data;
    let hash = 0;
    for (let i = 0; i < pixel.length; i += 44) hash = (Math.imul(hash, 31) + pixel[i]!) | 0;
    return String(hash);
  });
}

const titles = ['هكذا تُبنى الجامعة', 'هنا يبدأ عمل المقرّر', 'أُلارا، نظام تشغيل الجامعة'] as const;

for (const viewport of [{ width: 1440, height: 900 }, { width: 390, height: 844 }, { width: 430, height: 932 }]) {
  test(`the hero draws three acts in order and on reverse scroll at ${viewport.width}px`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.goto('/');
    const hero = page.locator('[data-terminal-hero]');
    await expect(hero).toHaveAttribute('data-terminal-hero-ready', '');
    await page.evaluate(() => document.fonts.ready.then(() => true));
    await expect(hero.getByRole('heading', { level: 1 })).toHaveText(titles[2]);
    await expect(hero.locator('#tl-hero-description li')).toHaveCount(3);
    // The extra visual beats have a longer sticky runway, not a timer.
    const runway = await hero.evaluate((element) => (element.clientHeight - innerHeight) / innerHeight);
    expect(runway).toBeGreaterThanOrEqual(viewport.width < 768 ? 3.49 : 3.94);
    const mobile = viewport.width < 640;
    const canvas = hero.locator('[data-terminal-campus-scene="scroll"]');
    expect(await canvas.evaluate((element: HTMLCanvasElement) => element.width / element.clientWidth))
      .toBeLessThanOrEqual(mobile ? 1.36 : 1.56);
    const active = hero.locator('[data-terminal-hero-title][data-active="true"]');
    const progress = async (fraction: number) => hero.evaluate((element, to) => {
      window.scrollTo({ top: window.scrollY + element.getBoundingClientRect().top + (element.clientHeight - window.innerHeight) * to, behavior: 'instant' });
    }, fraction);
    let previous = '';
    const hashes: string[] = [];
    for (const [fraction, act] of [[0.13, 0], [.54, 1], [.89, 2], [.54, 1]] as const) {
      await progress(fraction);
      await expect(active).toHaveText(titles[act]);
      await expect(active).toBeInViewport();
      await expect.poll(() => signature(canvas)).not.toBe(previous);
      const hash = await signature(canvas);
      hashes.push(hash);
      previous = hash;
    }
    expect(new Set(hashes.slice(0, 3)).size).toBe(3);
    expect(hashes[3]).toBe(hashes[1]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(viewport.width);
    const explore = hero.getByRole('link', { name: 'مرّر للاستكشاف' });
    await explore.focus();
    await expect(explore).toBeFocused();
    await explore.press('Enter');
    await expect(page).toHaveURL(/#product$/);
  });
}

test('reduced motion exposes a different static picture and readable copy for every act', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  const hero = page.locator('[data-terminal-hero]');
  await expect(hero.locator('.tl-hero-stage')).toHaveCSS('position', 'relative');
  expect(await hero.evaluate((element) => element.clientHeight / innerHeight)).toBeLessThan(2.5);
  await expect(hero.locator('[data-terminal-campus-scene="scroll"]')).toBeHidden();
  await page.evaluate(() => document.fonts.ready.then(() => true));
  const cards = hero.locator('[data-terminal-hero-card]');
  const hashes: string[] = [];
  for (const [i, title] of titles.entries()) {
    const card = cards.nth(i);
    await expect(card).toHaveCSS('opacity', '1');
    await expect(card.locator('[data-terminal-hero-title]')).toHaveText(title);
    const canvas = card.locator('[data-terminal-campus-scene="still"]');
    await canvas.scrollIntoViewIfNeeded();
    // The renderer may wait for visibility; verify its first pixel is opaque.
    await expect.poll(() => canvas.evaluate((el: HTMLCanvasElement) => el.getContext('2d')?.getImageData(0, 0, 1, 1).data[3])).toBe(255);
    hashes.push(await signature(canvas));
  }
  expect(new Set(hashes).size).toBe(3);
  await expect(hero).not.toHaveAttribute('data-terminal-hero-ready');
  await expect(hero.locator('#tl-hero-description li')).toHaveText([/مخطّط قاعة تدريس/, /مواعيد المحاضرات/, /مؤشّرات مجمّعة/]);
});


test('the three course studies and each role lens become visible during the same mobile chapter', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/');
  const hero = page.locator('[data-terminal-hero]');
  await expect(hero).toHaveAttribute('data-terminal-hero-ready', '');
  const canvas = hero.locator('[data-terminal-campus-scene="scroll"]');
  const active = hero.locator('[data-terminal-hero-title][data-active="true"]');
  const ink = async (fraction: number, chapter: string, row: number) => {
    await hero.evaluate((element, to) => window.scrollTo({
      top: scrollY + element.getBoundingClientRect().top + (element.clientHeight - innerHeight) * to,
      behavior: 'instant',
    }), fraction);
    await expect(active).toHaveText(chapter);
    return async () => canvas.evaluate((el: HTMLCanvasElement, y) => {
      const ctx = el.getContext('2d')!;
      const ratio = el.width / el.clientWidth;
      // Samples sit inside the studies, clear of the guide-line intersections.
      return [74, 195, 316].map((cx) => {
        const pixels = ctx.getImageData(Math.round((cx - 31) * ratio), Math.round(y * ratio), Math.round(62 * ratio), Math.round(19 * ratio)).data;
        let lime = 0;
        for (let i = 0; i < pixels.length; i += 4) {
          if (pixels[i]! > 90 && pixels[i + 1]! > 140 && pixels[i + 2]! < 85) lime++;
        }
        return lime;
      });
    }, row);
  };
  for (const [start, end, chapter, row] of [[.39, .59, titles[1], 400], [.717, .94, titles[2], 401]] as const) {
    await expect.poll(await ink(start, chapter, row)).toEqual([0, 0, 0]);
    const revealed = await ink(end, chapter, row);
    await expect.poll(async () => (await revealed()).every((n) => n >= 3)).toBe(true);
  }
});
