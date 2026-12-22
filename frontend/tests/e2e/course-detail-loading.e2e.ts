import { test, expect } from './fixtures/e2e';
import { LECTURE_ID, OFFERING_FULL, OFFERING_ID } from './fixtures/api-fixtures';
import { ok } from './fixtures/mock-transport';
import type { Page } from '@playwright/test';

const coursePath = `/student/courses/${OFFERING_ID}`;
const apiPath = `/api/v1/offerings/${OFFERING_ID}/full`;
const workspace = '.student-course-workspace';
const loadingStatus = 'جارٍ تحميل تفاصيل المقرّر';
const stockTitle = OFFERING_FULL.course.name;

function holdCourse(page: Page, payload: unknown = OFFERING_FULL) {
  let release = () => {};
  const hold = new Promise<void>(resolve => { release = resolve; });
  const ready = page.route(url => url.pathname === apiPath, async intercepted => {
    await hold;
    await intercepted.fulfill({ status: 200, json: ok(payload) });
  });
  return { ready, release };
}

test.use({ e2eRole: 'STUDENT', reducedMotion: 'reduce' });

for (const [width, height] of [[320, 740], [390, 844], [768, 1024], [1440, 900]] as const) {
  test(`course header reserves the same first slot through a held load at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    const course = holdCourse(page);
    await course.ready;
    const surface = page.locator(workspace);
    const status = surface.getByRole('status');
    const rail = surface.locator('.course-continue');
    const y = () => rail.evaluate(el => el.getBoundingClientRect().top + scrollY);
    let pendingY = 0;
    try {
      await page.goto(coursePath, { waitUntil: 'commit' });
      await expect(status).toHaveCount(1);
      await expect(status).toHaveText(loadingStatus);
      await expect(surface.getByRole('heading')).toHaveCount(0);
      await expect(surface.getByRole('link')).toHaveCount(0);
      await expect(rail).toHaveAttribute('aria-busy', 'true');
      await page.evaluate(() => document.fonts.ready.then(() => true));
      pendingY = await y();
    } finally {
      course.release();
    }
    await expect(surface.getByRole('heading', { level: 1, name: stockTitle })).toBeVisible();
    await expect(status).toHaveCount(0);
    await expect(surface.locator('.course-continue-next a')).toHaveAttribute('href', `/student/lectures/${LECTURE_ID}`);
    await page.evaluate(() => document.fonts.ready.then(() => true));
    // Allow a small font/line-box difference, not a newly inserted header.
    await expect.poll(async () => Math.abs((await y()) - pendingY)).toBeLessThanOrEqual(12);
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  });
}

const complete = {
  ...OFFERING_FULL,
  lectures: OFFERING_FULL.lectures.map(l => ({
    ...l,
    answeredCheckpoints: l._count.checkpoints,
    watchEvents: [{ watchedSec: l.durationSec, totalSec: l.durationSec, completed: true }],
  })),
};

for (const [state, payload, expectation] of [
  ['empty', { ...OFFERING_FULL, lectures: [], materials: [], assignments: [], schedule: [] }, 'خطة المنهج'],
  ['completed', complete, 'أنهيت محاضرات المقرّر'],
] as const) {
  test(`course ${state} state does not leave a fake continue action`, async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.route(url => url.pathname === apiPath, intercepted => intercepted.fulfill({ status: 200, json: ok(payload) }));
    await page.goto(coursePath, { waitUntil: 'commit' });
    const surface = page.locator(workspace);
    await expect(surface.getByRole('heading', { level: 1, name: stockTitle })).toBeVisible();
    const rail = surface.locator('.course-continue');
    await expect(rail.getByText(expectation, { exact: true })).toBeVisible();
    await expect(rail.getByRole('link')).toHaveCount(0);
    await expect(surface.getByRole('status').filter({ hasText: loadingStatus })).toHaveCount(0);
    await expect(surface.getByRole('navigation', { name: 'أقسام المقرّر' }).getByRole('link', { name: 'المحاضرات', exact: true })).toHaveAttribute('href', '#course-lectures');
  });
}

test('course failure keeps the real return action and retries without a fake header', async ({ page }) => {
  let healthy = false;
  await page.route(url => url.pathname === apiPath, intercepted => intercepted.fulfill({
    status: healthy ? 200 : 404,
    json: healthy ? ok(OFFERING_FULL) : { error: { code: 'NOT_FOUND', message: 'هذا المقرّر غير موجود' } },
  }));
  await page.goto(coursePath, { waitUntil: 'commit' });
  const surface = page.locator(workspace);
  await expect(surface.getByRole('alert')).toBeVisible();
  await expect(surface.getByRole('link', { name: 'العودة إلى مقرراتي' })).toHaveAttribute('href', '/student/courses');
  await expect(surface.getByRole('status')).toHaveCount(0);
  await expect(surface.locator('.course-continue')).toHaveCount(0);
  healthy = true;
  await surface.getByRole('button', { name: 'إعادة المحاولة' }).click();
  await expect(surface.getByRole('heading', { level: 1, name: stockTitle })).toBeVisible();
});

test('keyboard entry from the course list stays in the same document and exposes the real lecture link', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/student/courses', { waitUntil: 'commit' });
  const link = page.locator(`a[href="${coursePath}"]`).filter({ visible: true }).first();
  await link.focus();
  await expect(link).toBeFocused();
  const origin = await page.evaluate(() => performance.timeOrigin);
  await link.press('Enter');
  await expect(page).toHaveURL(url => url.pathname === coursePath);
  const surface = page.locator(workspace);
  await expect(surface.getByRole('heading', { level: 1, name: stockTitle })).toBeVisible();
  expect(await page.evaluate(() => performance.timeOrigin)).toBe(origin);
  const next = surface.locator('.course-continue-next').getByRole('link');
  await expect(next).toHaveAttribute('href', `/student/lectures/${LECTURE_ID}`);
  await next.focus();
  await expect(next).toBeFocused();
});
