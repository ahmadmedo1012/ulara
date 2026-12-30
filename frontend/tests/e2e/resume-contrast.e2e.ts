import sharp from 'sharp';
import { expect, test } from './fixtures/e2e';
import type { Locator } from '@playwright/test';

const selectors = [
  '.dash-resume-lecture > span', '.dash-resume-segments .ind-microlabel',
  '.dash-resume-segcount', '.dash-resume-side-note .font-mono', '.dash-resume-side-note > bdi:last-child',
] as const;

function ratio(fg: number[], bg: number[]) {
  const lum = (rgb: number[]) => rgb.reduce((sum, v, i) => {
    const x = v / 255;
    return sum + [0.2126, 0.7152, 0.0722][i]! * (x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4);
  }, 0);
  const a = lum(fg), b = lum(bg);
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}

async function measure(band: Locator, parts: readonly string[]) {
  const samples = await band.evaluate((card, parts) => {
    const bounds = card.getBoundingClientRect();
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 1;
    const ctx = canvas.getContext('2d')!;
    return parts.map(selector => {
      const el = card.querySelector(selector);
      if (!el) throw new Error(`Missing measurement: ${selector}`);
      const foreground = getComputedStyle(el).color;
      ctx.clearRect(0, 0, 1, 1);
      ctx.fillStyle = foreground;
      ctx.fillRect(0, 0, 1, 1);
      const rects = Array.from(el.getClientRects()).filter(rect => rect.width > 0 && rect.height > 0);
      const points = rects.flatMap(rect => [0.25, 0.5, 0.75].map(fraction => ({
        x: rect.left - bounds.left + rect.width * fraction,
        y: rect.top - bounds.top + rect.height * 0.5,
      })));
      return { selector, points, foreground: Array.from(ctx.getImageData(0, 0, 1, 1).data).slice(0, 3) };
    });
  }, parts);
  // Keep every painted surface, border and overlay, but hide the glyphs
  // briefly to sample the real background at their line boxes.
  const softText = parts.join(',');
  const png = await band.screenshot({ scale: 'css', animations: 'disabled', style: `${softText} { -webkit-text-fill-color: transparent !important; }` });
  const { data, info } = await sharp(png).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  return samples.map(({selector, foreground, points}) => {
    const readings = points.map(({x,y}) => {
      if (x < 0 || x >= info.width || y < 0 || y >= info.height) throw new Error(`${selector}: measurement outside band`);
      const offset = (Math.floor(y) * info.width + Math.floor(x)) * info.channels;
      return ratio(foreground, [...data.subarray(offset, offset + 3)]);
    });
    return { selector, result: Math.min(...readings) };
  });
}

for (const theme of ['light','dark'] as const) {
  test.describe(theme, () => {
    test.use({e2eRole:'STUDENT', themeSeed:theme, reducedMotion:'reduce',viewport:{width:390,height:844}});
    test('resume band and semester ruler clear AA against painted surfaces', async ({ page }, info) => {
      await page.goto('/student/dashboard');
      const band = page.locator('.dash-resume-card').filter({ hasText: 'الخوارزميات الجشعة' });
      await expect(band.locator('.dash-resume-segcount')).toHaveText(/\d|[٠-٩]/, {timeout:30_000});
      await page.evaluate(() => document.fonts.ready);
      for (const width of [390,1280]) {
        await page.setViewportSize({width,height:844});
        const png = await band.screenshot({scale:'css',animations:'disabled'});
        await info.attach(`resume-${theme}-${width}`,{body:png,contentType:'image/png'});
        if (process.env.ULARA_RESUME_EVIDENCE) {
          await band.screenshot({path:`${process.env.ULARA_RESUME_EVIDENCE}/resume-${theme}-${width}.png`,scale:'css',animations:'disabled'});
        }
        const semester = page.locator('.r319s-term');
        const semesterReadings = await measure(semester, ['.r319s-ruler-head']);
        if (process.env.ULARA_RESUME_EVIDENCE) {
          await semester.screenshot({path:`${process.env.ULARA_RESUME_EVIDENCE}/semester-${theme}-${width}.png`,scale:'css',animations:'disabled'});
        }
        for (const { selector, result } of [...await measure(band, selectors), ...semesterReadings]) {
          console.log(`${theme} ${width} ${selector} ${result.toFixed(2)}:1`);
          expect.soft(result, `${theme} at ${width}px ${selector}`).toBeGreaterThanOrEqual(4.5);
        }
      }
    });
    test('today remains distinct and readable in the week strip', async ({ page }, info) => {
      await page.goto('/student/dashboard');
      const strip = page.locator('.ind-sched');
      const active = strip.locator('.ind-sched-day[aria-current="date"]');
      const dayName = '.ind-sched-head > .ind-sched-dayname';
      const dayDate = '.ind-sched-head > .ind-sched-date';
      for (const width of [768, 1280]) {
        await page.setViewportSize({ width, height: 844 });
        await expect(active).toHaveCount(1, { timeout: 30_000 });
        await expect(active.locator(dayName)).toBeVisible();
        await active.scrollIntoViewIfNeeded();
        await page.evaluate(() => document.fonts.ready);
        const ground = (locator: Locator) => locator.evaluate(el => getComputedStyle(el).backgroundColor);
        expect(await ground(active.locator('.ind-sched-head'))).not.toBe(
          await ground(strip.locator('.ind-sched-day:not([aria-current]) .ind-sched-head').first()),
        );
        for (const { selector, result } of await measure(active, [dayName, dayDate])) {
          console.log(`${theme} ${width} ${selector} ${result.toFixed(2)}:1`);
          expect.soft(result, `${theme} at ${width}px ${selector}`).toBeGreaterThanOrEqual(4.5);
        }
        const png = await strip.screenshot({ scale: 'css', animations: 'disabled' });
        await info.attach(`schedule-${theme}-${width}`, { body: png, contentType: 'image/png' });
        if (process.env.ULARA_RESUME_EVIDENCE) {
          await strip.screenshot({ path: `${process.env.ULARA_RESUME_EVIDENCE}/schedule-${theme}-${width}.png`, scale: 'css', animations: 'disabled' });
        }
      }
    });
    test('quiet class chip stays readable without changing its meaning', async ({ page }, info) => {
      await page.setViewportSize({ width: 1280, height: 844 });
      // P20: the live class has no row while the «now» card shows it, so read the
      // row after it ends (11:00 on the fixture clock).
      await page.clock.setFixedTime('2026-03-15T11:00:00.000Z');
      await page.goto('/student/dashboard');
      const row = page.locator('.pf-today-item').filter({ hasText: 'قاعة A2' }).first();
      const selector = '.r319s-chip--quiet';
      const chip = row.locator(selector);
      await expect(chip).toHaveText('محاضرة', { timeout: 30_000 });
      await row.scrollIntoViewIfNeeded();
      await page.evaluate(() => document.fonts.ready);
      const result = (await measure(row, [selector]))[0]!.result;
      console.log(`${theme} 1280 ${selector} ${result.toFixed(2)}:1`);
      const png = await row.screenshot({ scale: 'css', animations: 'disabled' });
      await info.attach(`quiet-chip-${theme}`, { body: png, contentType: 'image/png' });
      if (process.env.ULARA_RESUME_EVIDENCE) {
        await row.screenshot({ path: `${process.env.ULARA_RESUME_EVIDENCE}/quiet-chip-${theme}.png`, scale: 'css', animations: 'disabled' });
      }
      expect(result).toBeGreaterThanOrEqual(4.5);
    });
  });
}
