import { test, expect } from './fixtures/e2e';
import type { Page } from '@playwright/test';

test.use({ e2eRole: 'guest' });

/** Scrolls to the middle of one step of the held section around `inside`. */
const toStep = (page: Page, inside: string, step: number) => page.locator(inside).evaluate((node, step) => {
  const wrap = node.closest('.tl-held')!;
  const stage = wrap.querySelector<HTMLElement>('.tl-held__stage')!;
  const run = wrap.querySelector<HTMLElement>('.tl-held__run')!;
  const steps = Number(run.style.getPropertyValue('--tl-held-steps'));
  const top = parseFloat(stage.style.getPropertyValue('--tl-held-top')) || 0;
  window.scrollTo({ top: window.scrollY + wrap.getBoundingClientRect().top - top + run.offsetHeight * (step + 0.5) / steps, behavior: 'instant' });
  return top;
}, step);

for (const [width, height] of [[390, 844], [1440, 900]] as const) {
  test(`held sections stay put and walk through every part at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.goto('/');
    const features = page.locator('#r453-features');
    await features.waitFor();
    for (const step of [0, 1, 2, 3]) {
      const top = await toStep(page, '#r453-features', step);
      await expect(features.getByRole('tab').nth(step)).toHaveAttribute('aria-selected', 'true');
      expect(Math.round((await features.boundingBox())!.y)).toBe(Math.round(top));
    }
    const roles = page.locator('#connected-roles');
    for (const step of [0, 1, 2, 3, 4, 5]) {
      await toStep(page, '#connected-roles .terminal-story-roles', step);
      await expect(roles.getByRole('tab').nth(step % 3)).toHaveAttribute('aria-selected', 'true');
      await expect(roles.getByRole('button', { name: 'النتائج والتقارير' })).toHaveAttribute('aria-pressed', String(step >= 3));
    }
    const atlas = page.locator('.r453-capabilities__map').getByRole('button');
    for (const step of [0, 2, 4]) {
      await toStep(page, '.r453-capabilities__map', step);
      await expect(atlas.nth(step)).toHaveAttribute('aria-pressed', 'true');
    }
    if (width >= 768) {
      for (const step of [0, 1, 2]) {
        await toStep(page, '.tl-entries', step);
        await expect(page.locator('.tl-entry').nth(step)).toHaveAttribute('data-current', 'true');
      }
    }
    // A tap moves to that part, and scrolling on does not undo it at once.
    await roles.getByRole('tab').nth(0).click();
    await expect(roles.getByRole('tab').nth(0)).toHaveAttribute('aria-selected', 'true');
    await page.mouse.wheel(0, 20);
    await page.waitForTimeout(600);
    await expect(roles.getByRole('tab').nth(0)).toHaveAttribute('aria-selected', 'true');
  });
}

test('reduced motion leaves the sections scrolling freely', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await page.locator('#r453-features').waitFor();
  for (const run of await page.locator('.tl-held__run').all()) await expect(run).toBeHidden();
  await expect(page.locator('#r453-features')).not.toHaveCSS('position', 'sticky');
});

/** Whether the element is what a tap on its middle would hit: on screen and not under anything. */
const uncovered = (page: Page, selector: string) => page.locator(selector).evaluate((node) => {
  const box = node.getBoundingClientRect();
  const hit = document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2);
  return Boolean(hit && node.contains(hit));
});

test('on a phone each role card rests on its own, and no card covers another', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/');
  await page.locator('#faq').waitFor();
  const cards = ['#entry-student', '#entry-teacher', '#institutions'];
  for (const id of cards) await expect(page.locator(id)).toHaveCSS('position', 'sticky');
  // Scrolling a little past its resting line leaves a card where it is.
  for (const id of cards) {
    await page.locator(id).evaluate((node) => {
      const rest = parseFloat(getComputedStyle(node).top);
      window.scrollTo({ top: window.scrollY + node.parentElement!.getBoundingClientRect().top - rest + 120, behavior: 'instant' });
    });
    // Polled: the card's entrance animation moves it for a moment.
    await expect.poll(() => page.locator(id).evaluate((node) => Math.abs(node.getBoundingClientRect().top - parseFloat(getComputedStyle(node).top)))).toBeLessThan(2);
  }
  // Section links followed from further down the page, then from above.
  for (const from of ['faq', 'top']) {
    for (const id of cards) {
      await page.evaluate((from) => window.scrollTo({ top: from === 'top' ? 0 : document.documentElement.scrollHeight, behavior: 'instant' }), from);
      // One navigation, as a click is: clearing the hash first queues a second one the fallback cannot follow.
      await page.evaluate((id) => { history.replaceState(history.state, '', '/'); window.location.hash = id; }, id);
      await expect.poll(() => uncovered(page, `${id} h3`)).toBe(true);
      await expect.poll(() => uncovered(page, `${id} a`)).toBe(true);
    }
  }
  // Tabbing backwards up the cards keeps the focused link on screen.
  await page.evaluate(() => window.scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' }));
  await page.locator('#institutions a').focus();
  await expect.poll(() => uncovered(page, '#institutions a')).toBe(true);
  for (const id of ['#entry-teacher', '#entry-student']) {
    await page.keyboard.press('Shift+Tab');
    await expect(page.locator(`${id} a`)).toBeFocused();
    await expect.poll(() => uncovered(page, `${id} a`)).toBe(true);
  }
});

/** What a reader can actually see: inside the screen, below the header, not cut off. */
const hidden = (page: Page, inside: string) => page.locator(inside).evaluate((stage) => {
  const header = document.querySelector('.tl-header')!.getBoundingClientRect().bottom;
  const wrong: string[] = [];
  const panel = [...stage.querySelectorAll<HTMLElement>('[data-held-fit]')].find((box) => box.offsetHeight)!;
  const controls = [...stage.querySelectorAll('[data-held-anchor] button, [data-held-anchor] ~ [role="tablist"] button')];
  for (const node of [...controls, ...panel.querySelectorAll('h3, p, li, a, figure')]) {
    const box = node.getBoundingClientRect();
    if (box.height && (box.top < header - 1 || box.bottom > window.innerHeight + 1)) wrong.push(`${node.tagName} ${node.textContent?.slice(0, 30)} ${Math.round(box.top)}-${Math.round(box.bottom)}`);
  }
  if (panel.scrollHeight > panel.clientHeight + 1) wrong.push(`clipped ${panel.scrollHeight}/${panel.clientHeight}`);
  const plate = panel.querySelector('.terminal-story-board-plate');
  if (plate && plate.getBoundingClientRect().bottom > plate.parentElement!.getBoundingClientRect().bottom + 1) wrong.push('drawing spills out of its board');
  const art = panel.querySelector('svg:not(.lucide)')?.getBoundingClientRect();
  if (!art || art.height < 40) wrong.push(`diagram ${art?.height}`);
  return wrong;
});

for (const [width, height] of [[320, 568], [360, 640], [375, 667], [390, 664], [390, 844], [1366, 650], [1440, 900]] as const) {
  test(`every held step is fully on screen at ${width}x${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.goto('/');
    await page.locator('#r453-features').waitFor();
    await page.evaluate(() => document.fonts.ready);
    const sections = [['#r453-features', 4], ['#connected-roles .terminal-story-roles', 6], ['#journey > .tl-held__stage', 4], ['.terminal-story-stage', 6]] as const;
    for (const [inside, steps] of sections) {
      // Wide screens keep their own pinned layout for the steps of work and the course journey.
      if (await page.locator(inside).evaluate((node) => node.parentElement!.hasAttribute('data-off'))) {
        expect(width).toBeGreaterThanOrEqual(1366);
        continue;
      }
      await expect(page.locator(inside)).toHaveCSS('position', 'sticky');
      for (let step = 0; step < steps; step++) {
        await toStep(page, inside, step);
        await expect.poll(() => hidden(page, inside)).toEqual([]);
      }
    }
  });
}

test('a short landscape screen holds a section only when the whole step fits', async ({ page }) => {
  await page.setViewportSize({ width: 844, height: 390 });
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/');
  await page.locator('#r453-features').waitFor();
  // The course roles cannot fit here, so they scroll freely.
  await expect(page.locator('#connected-roles .terminal-story-roles')).not.toHaveCSS('position', 'sticky');
  await expect(page.locator('#connected-roles .tl-held__run')).toBeHidden();
  if (await page.locator('#r453-features').evaluate((node) => getComputedStyle(node).position === 'sticky')) {
    await toStep(page, '#r453-features', 1);
    await expect.poll(() => hidden(page, '#r453-features')).toEqual([]);
  }
});

test('a tab picked on the way in does not put the hold out of step', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/');
  const features = page.locator('#r453-features');
  await features.waitFor();
  await features.locator('xpath=..').evaluate((node) => window.scrollTo({ top: window.scrollY + node.getBoundingClientRect().top - 200, behavior: 'instant' }));
  await features.getByRole('tab').nth(2).click();
  await expect(features.getByRole('tab').nth(2)).toHaveAttribute('aria-selected', 'true');
  for (const step of [0, 1]) {
    await toStep(page, '#r453-features', step);
    await expect(features.getByRole('tab').nth(step)).toHaveAttribute('aria-selected', 'true');
  }
});

test('on a phone, scrolling walks the steps of work and the course journey', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/');
  await page.locator('#journey').waitFor();
  for (const [inside, group, steps] of [['#journey > .tl-held__stage', '.tl-step-track', 4], ['.terminal-story-stage', '.terminal-story-chapters', 6]] as const) {
    // A fresh page each time: the smooth scroll left by the last section's tap would fight the next jump.
    await page.goto('/');
    await page.locator('#journey').waitFor();
    for (let step = 0; step < steps; step++) {
      await toStep(page, inside, step);
      await expect(page.locator(group).getByRole('button').nth(step)).toHaveAttribute('aria-pressed', 'true');
    }
    // A stage that changes height between steps moves its own hold boundary and flickers.
    const heights = new Set<number>();
    for (let step = 0; step < steps; step++) {
      await toStep(page, inside, step);
      await expect(page.locator(group).getByRole('button').nth(step)).toHaveAttribute('aria-pressed', 'true');
      heights.add(await page.locator(inside).evaluate((node) => (node as HTMLElement).offsetHeight));
    }
    expect([...heights]).toHaveLength(1);
    // Picking an earlier step by hand moves the page there, so it stays picked.
    await page.locator(group).getByRole('button').nth(1).click();
    await page.mouse.wheel(0, 10);
    await page.waitForTimeout(600);
    await expect(page.locator(group).getByRole('button').nth(1)).toHaveAttribute('aria-pressed', 'true');
  }
});

for (const [width, height] of [[1280, 640], [1024, 600]] as const) {
  test(`the course journey holds in a short wide window (${width}x${height})`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.goto('/');
    const stage = page.locator('.terminal-story-stage');
    await stage.scrollIntoViewIfNeeded();
    await expect(stage).toHaveCSS('position', 'sticky');
    await expect(page.locator('.terminal-story-track')).not.toHaveAttribute('data-free', /.*/);
    // Everything from the chapter buttons down fits under the header.
    await expect.poll(() => stage.evaluate((node) => {
      const header = document.querySelector('.tl-header')!.getBoundingClientRect().bottom;
      const timeline = node.querySelector('.terminal-story-timeline')!.getBoundingClientRect().top;
      const bottom = node.querySelector('.terminal-story-figure figcaption')!.getBoundingClientRect().bottom;
      return Math.round(bottom - timeline) <= Math.round(innerHeight - header);
    })).toBe(true);
  });
}

// Too short for the whole journey: held here, later steps cut off the previous and next buttons.
for (const [width, height] of [[844, 390], [932, 430]] as const) {
  test(`the course journey scrolls freely on a landscape phone (${width}x${height})`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.goto('/');
    await page.locator('.terminal-story-stage').scrollIntoViewIfNeeded();
    await expect(page.locator('.terminal-story-track')).toHaveAttribute('data-free', /.*/);
  });
}
