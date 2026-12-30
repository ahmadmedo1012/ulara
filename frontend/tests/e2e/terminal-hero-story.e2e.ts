import { test, expect } from './fixtures/e2e';
import type { Locator } from '@playwright/test';
import sharp from 'sharp';

// Sample the actual canvas output, not just the title or animation clock.
async function frame(canvas: Locator) {
  // Repeated getImageData can switch Chromium's Canvas raster backend.
  return canvas.evaluate((element: HTMLCanvasElement) => element.toDataURL());
}

async function rasterDifference(first: string, second: string) {
  if (first === second) return 0;
  const [a,b] = await Promise.all([first,second].map(data =>
    sharp(Buffer.from(data.slice(data.indexOf(',') + 1), 'base64')).raw().toBuffer(),
  ));
  if (!a || !b || a.length !== b.length) return 255;
  let total = 0;
  for (let i=0; i<a.length; i++) total += Math.abs(a[i]! - b[i]!);
  return total / a.length;
}

async function scrub(hero: Locator, fraction: number) {
  await hero.evaluate((element, to) => window.scrollTo({
    top: scrollY + element.getBoundingClientRect().top + (element.clientHeight - innerHeight) * to,
    behavior: 'instant',
  }), fraction);
  await expect.poll(() => hero.evaluate((el, target) => {
    const runway = el.clientHeight - innerHeight;
    const actual = Math.max(0, -el.getBoundingClientRect().top / runway);
    const paint = Number(el.style.getPropertyValue('--terminal-progress'));
    return Math.abs(actual - target) < .002 && Math.abs(paint - actual) < .0011;
  }, fraction)).toBe(true);
  // Observe the drawn frame, not only the title update in the scroll driver.
  await hero.evaluate(() => new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))));
}

const titles = ['هكذا تُبنى الجامعة', 'هنا يبدأ عمل المقرّر', 'أُلارا، نظام تشغيل المؤسسة التعليمية'] as const;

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
    // The reading runway grows by half a viewport without adding a fourth act.
    const runway = await hero.evaluate((element) => (element.clientHeight - innerHeight) / innerHeight);
    expect(runway).toBeCloseTo(viewport.width < 768 ? 4 : 4.45, 1);
    const mobile = viewport.width < 640;
    const canvas = hero.locator('[data-terminal-campus-scene="scroll"]');
    expect(await canvas.evaluate((element: HTMLCanvasElement) => element.width / element.clientWidth))
      .toBeLessThanOrEqual(mobile ? 1.36 : 1.56);
    const active = hero.locator('[data-terminal-hero-title][data-active="true"]');
    await scrub(hero, 0);
    const opening = await frame(canvas);
    let previous = opening;
    const frames: string[] = [];
    // Sample intermediate beats, a rapid jump and the same frames in reverse.
    for (const [fraction, act] of [[.13,0],[.265,0],[.47,1],[.60,1],[.79,2],[.96,2],[.60,1],[.47,1]] as const) {
      await scrub(hero, fraction);
      await expect(active).toHaveText(titles[act]);
      await expect(active).toBeInViewport();
      if (frames.length >= 6) {
        const original = frames[frames.length === 6 ? 3 : 2]!;
        // Permit only subpixel raster noise. The representative 430px frame
        // differs by at most 2/255 in a few blended pixels on Chromium.
        await expect.poll(async () => rasterDifference(await frame(canvas), original)).toBeLessThan(.025);
      } else {
        await expect.poll(async () => rasterDifference(await frame(canvas), previous)).toBeGreaterThan(.1);
      }
      previous = await frame(canvas);
      frames.push(previous);
      expect(await hero.locator('.tl-hero-stage').evaluate(el => Math.abs(el.getBoundingClientRect().top))).toBeLessThan(1.5);
    }
    expect(new Set(frames.slice(0, 6)).size).toBe(6);
    await scrub(hero, 0);
    await expect.poll(async () => rasterDifference(await frame(canvas), opening)).toBeLessThan(.025);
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
    hashes.push(await frame(canvas));
  }
  expect(new Set(hashes).size).toBe(3);
  await expect(hero).not.toHaveAttribute('data-terminal-hero-ready');
  await expect(hero.locator('#tl-hero-description li')).toHaveText([/مخطّط قاعة تدريس/, /سجلّه الأكاديمي/, /مؤشّرات مجمّعة/]);
});


test('the record and scoped views are drawn at different moments in their chapters', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/');
  const hero = page.locator('[data-terminal-hero]');
  await expect(hero).toHaveAttribute('data-terminal-hero-ready', '');
  await page.evaluate(() => document.fonts.ready.then(() => true));
  const canvas = hero.locator('[data-terminal-campus-scene="scroll"]');
  const active = hero.locator('[data-terminal-hero-card]:has([data-active="true"]) [data-terminal-hero-detail]');
  // Sample within the left record or the three role lenses, clear of the
  // supply lines and borders. The test observes coloured pixels, not DOM flags.
  const ink = (zones: readonly (readonly [number, number, number, number])[]) => canvas.evaluate((el: HTMLCanvasElement, zones) => {
    const ctx = el.getContext('2d')!;
    const dx = el.width / el.clientWidth, dy = el.height / el.clientHeight;
    return zones.map(([x,y,w,h]) => {
      const data = ctx.getImageData(Math.round(x*dx),Math.round(y*dy),Math.round(w*dx),Math.round(h*dy)).data;
      let count = 0;
      for (let i=0; i<data.length; i+=4) if (data[i]! > 95 && data[i+1]! > 140 && data[i+2]! < 84) count++;
      return count;
    });
  }, zones);
  const record = [[41,494,30,42]] as const;
  await scrub(hero,.46);
  await expect(active).toContainText('يلتقي المدرّس والطلبة');
  expect(await ink(record)).toEqual([0]);
  await scrub(hero,.615);
  await expect(active).toContainText('سجلّه الأكاديمي');
  await expect.poll(async () => (await ink(record))[0]).toBeGreaterThan(8);
  const lenses = [[280,385,60,50],[164,385,60,50],[48,385,60,50]] as const;
  await scrub(hero,.693);
  expect(await ink(lenses)).toEqual([0,0,0]);
  await scrub(hero,.966);
  await expect(active).toContainText('للطالب نتائجه وحده');
  await expect.poll(async () => (await ink(lenses)).every(n => n > 8)).toBe(true);
});

test('landscape title occupies the space beside the later drawings', async ({ page }) => {
  await page.setViewportSize({ width: 844, height: 390 });
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/');
  const hero = page.locator('[data-terminal-hero]');
  await expect(hero).toHaveAttribute('data-terminal-hero-ready','');
  await scrub(hero,.60);
  const caption = hero.locator('.tl-hero-titles');
  await expect(caption).toBeInViewport();
  const bounds = await caption.boundingBox();
  expect(bounds?.x).toBeGreaterThan(844 * .57);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(844);
});
