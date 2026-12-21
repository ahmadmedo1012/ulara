import { test, expect } from './fixtures/e2e';

const topics = [
  { name: 'الهيكل', diagram: 'atlas-organization', caption: /تتدرّج الوحدات/ },
  { name: 'التعلّم', diagram: 'module-student', caption: /يصل الطالب من جدوله/ },
  { name: 'التقييم', diagram: 'teacher-assignments', caption: /يبقى الواجب وتسليمه/ },
  { name: 'التواصل', diagram: 'atlas-communication', caption: /تنبيهات الجامعة ومحادثات/ },
  { name: 'التقارير', diagram: 'admin-reports', caption: /يُراجِع المخوّلون/ },
] as const;

for (const [width, height, colorScheme, reducedMotion] of [
  [320, 740, 'light', 'no-preference'],
  [768, 1024, 'light', 'no-preference'],
  [1440, 900, 'dark', 'no-preference'],
  [390, 844, 'dark', 'reduce'],
] as const) {
  test(`the atlas keeps selection, focus and explanation together (${width}, ${reducedMotion})`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.emulateMedia({ colorScheme, reducedMotion });
    await page.goto('/');
    const atlas = page.locator('.r453-capabilities__map');
    const controls = atlas.getByRole('group', { name: 'خرائط الإمكانات' });
    const buttons = controls.getByRole('button');
    const note = atlas.getByRole('status');
    const caption = note.locator('span');
    const diagram = atlas.getByRole('img');
    await atlas.scrollIntoViewIfNeeded();
    await page.evaluate(() => document.fonts.ready.then(() => true));
    await expect(buttons).toHaveCount(topics.length);
    await expect(note).toHaveAttribute('aria-atomic', 'true');
    const noteId = await note.getAttribute('id');
    expect(noteId).toBeTruthy();
    const liveRegion = await note.elementHandle();
    await expect(caption).toHaveCSS('animation-name', 'none');

    async function expectSelection(topic: (typeof topics)[number], focus: boolean) {
      const active = controls.getByRole('button', { name: topic.name, pressed: true });
      await expect(active).toHaveAttribute('aria-controls', noteId!);
      await expect(controls.getByRole('button', { pressed: true })).toHaveCount(1);
      if (focus) await expect(active).toBeFocused();
      await expect(note).toHaveText(topic.caption);
      await expect(note).toBeVisible();
      await expect(diagram).toHaveAttribute('data-academic-diagram', topic.diagram);
      await expect(diagram).toHaveAccessibleName(/\p{Script=Arabic}/u);
      expect(await liveRegion!.evaluate(el => el.isConnected)).toBe(true);
      await expect.poll(() => atlas.evaluate(el => ({
        atlasOverflow: Math.max(0, el.scrollWidth - el.clientWidth),
        pageOverflow: Math.max(0, document.documentElement.scrollWidth - innerWidth),
      }))).toEqual({ atlasOverflow: 0, pageOverflow: 0 });
    }

    await expectSelection(topics[0], false);
    await buttons.nth(0).focus();
    await buttons.nth(0).press('Enter'); // Re-activating selected topic should not animate it.
    await expect(caption).toHaveCSS('animation-name', 'none');
    await page.keyboard.press('Tab');
    await expect(buttons.nth(1)).toBeFocused();
    await page.keyboard.press('Space');
    await expectSelection(topics[1], true);
    const signal = diagram.locator('.terminal-academic-diagram__signal');
    if (reducedMotion === 'reduce') {
      await expect(caption).toHaveCSS('animation-name', 'none');
      await expect(caption).toHaveCSS('transform', 'none');
      await expect(signal).toHaveCSS('animation-name', 'none');
    } else {
      await expect(caption).toHaveCSS('animation-name', 'r453-capabilities-map-caption-in');
      await expect(signal).toHaveCSS('animation-name', 'terminal-academic-signal-in');
      await expect(caption).toHaveCSS('animation-duration', (await signal.evaluate(el => getComputedStyle(el).animationDuration)));
      await expect(caption).toHaveCSS('animation-timing-function', (await signal.evaluate(el => getComputedStyle(el).animationTimingFunction)));
      await expect(caption).toHaveCSS('transform', 'none');
    }
    await page.keyboard.press('Tab');
    await expect(buttons.nth(2)).toBeFocused();
    await page.keyboard.press('Enter');
    await expectSelection(topics[2], true);
    await buttons.nth(3).click();
    await expectSelection(topics[3], false);
    await buttons.nth(4).click();
    await expectSelection(topics[4], false);
    await buttons.nth(0).press('Enter');
    await expectSelection(topics[0], true);
  });
}

test('the atlas wraps controls and keeps a readable numbered legend with enlarged type', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 740 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await page.addStyleTag({ content: 'html { font-size: 200% !important; }' });
  const atlas = page.locator('.r453-capabilities__map');
  const assessment = atlas.getByRole('button', { name: topics[2].name });
  await assessment.press('Enter');
  await expect(assessment).toBeFocused();
  await expect(atlas.getByRole('status')).toHaveText(topics[2].caption);
  const legend = atlas.locator('.terminal-academic-diagram__legend');
  await expect(legend).toBeVisible();
  await expect(legend.locator('li')).toHaveCount(3);
  expect(await atlas.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
});
