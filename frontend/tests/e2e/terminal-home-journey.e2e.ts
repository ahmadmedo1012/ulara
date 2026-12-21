import { test, expect } from './fixtures/e2e';

const scenes = [
  { title: 'نسّق الحضور والجداول', short: 'الحضور', code: 'SESSION' },
  { title: 'سلّم المحاضرات والمواد', short: 'المواد', code: 'LEARNING' },
  { title: 'أدِر الاختبارات والواجبات', short: 'التقييم', code: 'ASSESSMENT' },
  { title: 'حلّل الدرجات والتقارير', short: 'التقارير', code: 'REPORTS' },
] as const;

for (const view of [
  { width: 320, height: 740, reducedMotion: 'reduce', zoom: true },
  { width: 844, height: 390, reducedMotion: 'no-preference', zoom: false },
  { width: 1440, height: 900, reducedMotion: 'no-preference', zoom: false },
] as const) {
  test(`the public Journey pairs the four steps with their drawings at ${view.width}px`, async ({ page }) => {
    await page.setViewportSize({ width: view.width, height: view.height });
    await page.emulateMedia({ reducedMotion: view.reducedMotion });
    await page.goto('/');
    if (view.zoom) await page.addStyleTag({ content: 'html { font-size: 200% !important; }' });
    const journey = page.getByRole('region', { name: 'خطوات العمل على أُلارا' });
    const steps = journey.getByRole('group', { name: 'الخطوات' });
    const buttons = steps.getByRole('button');
    const drawing = journey.locator('.tl-feature-frame[data-current="true"]');
    const previous = journey.getByRole('button', { name: 'الخطوة السابقة' });
    const next = journey.getByRole('button', { name: 'الخطوة التالية' });
    const action = journey.getByRole('link', { name: 'ابنِ المنظومة التي تحتاجها' });
    await journey.locator('.tl-step-track').scrollIntoViewIfNeeded();
    await page.evaluate(() => document.fonts.ready.then(() => true));
    await expect(buttons).toHaveText(scenes.map((s, i) => `0${i + 1}${s.short}`));
    await expect(action).toHaveAttribute('href', '/auth/register');
    await expect(journey.locator('.tl-feature-layout')).toHaveCSS('position', view.width >= 1120 ? 'sticky' : 'static');
    const shapes = new Set<string>();
    const panelHeight = await journey.locator('article').evaluate(el => el.clientHeight);
    for (const i of [0, 1, 2, 3, 1, 0]) {
      const scene = scenes[i]!;
      const target = buttons.nth(i);
      await target.scrollIntoViewIfNeeded();
      await target.press('Enter');
      await expect(target).toBeFocused();
      await expect(target).toHaveAttribute('aria-pressed', 'true');
      await expect(steps.getByRole('button', { pressed: true })).toHaveCount(1);
      await expect(journey.getByRole('heading', { name: scene.title })).toBeVisible();
      await expect(journey.getByRole('heading', { level: 3 })).toHaveCount(1);
      expect(await journey.locator('article').evaluate(el => el.clientHeight)).toBe(panelHeight);
      await expect(drawing).toHaveCount(1);
      await expect(drawing).toHaveCSS('opacity', '1');
      await expect(drawing.locator('.tl-feature-art-meta bdi')).toHaveText(`ULARA / ${scene.code}`);
      const legend = journey.getByRole('list', { name: 'العناصر في المخطّط' });
      await expect(legend.getByRole('listitem')).toHaveCount(3);
      const indices = ['01', '02', '03'];
      await expect(legend.locator('bdi')).toHaveText(indices);
      await expect(drawing.locator('.tl-feature-point text')).toHaveText(indices);
      shapes.add(await drawing.locator('svg').innerHTML());
      if (i === 0) await expect(previous).toBeDisabled();
      if (i === 3) await expect(next).toBeDisabled();
    }
    expect(shapes.size).toBe(4);
    if (view.reducedMotion === 'reduce') {
      expect(await drawing.evaluate(el => el.getAnimations({ subtree: true }).some(a => Number(a.effect?.getTiming().duration) >= 16))).toBe(false);
      await expect(journey.locator('.tl-feature-copy-step')).toHaveCSS('animation-name', 'none');
    } else {
      await expect(drawing).toHaveCSS('transition-duration', '0.45s');
    }
    await expect(drawing.locator('svg')).toHaveCSS('transform', 'none');
    await expect.poll(() => journey.evaluate(el => ({
      page: Math.max(0, document.documentElement.scrollWidth - innerWidth),
      visual: Math.max(0, el.querySelector('.tl-feature-visual')!.scrollWidth - el.querySelector('.tl-feature-visual')!.clientWidth),
    }))).toEqual({ page: 0, visual: 0 });
    await next.click();
    await expect(journey.getByRole('status')).toHaveText(scenes[1].title);
    await previous.click();
    await expect(journey.getByRole('status')).toHaveText(scenes[0].title);
    await action.scrollIntoViewIfNeeded();
    await expect(action).toBeInViewport();
  });
}

test('desktop Journey follows the existing scroll playhead forwards and backwards', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/');
  const journey = page.locator('#journey');
  await journey.waitFor();
  await page.evaluate(() => document.fonts.ready.then(() => true));
  for (const i of [0, 1, 2, 3, 2, 1, 0]) {
    await journey.evaluate((el, index) => {
      const y = el.getBoundingClientRect().top + scrollY + (el.clientHeight - innerHeight) * (index + .4) / 4;
      window.scrollTo({ top: y, behavior: 'instant' });
    }, i);
    await expect(journey.locator('[data-terminal-step]').nth(i)).toHaveAttribute('aria-pressed', 'true');
    await expect(journey.getByRole('heading', { name: scenes[i]!.title })).toBeVisible();
  }
  await expect(journey.getByRole('status')).toBeEmpty(); // Passive scroll must not flood announcements.
});
