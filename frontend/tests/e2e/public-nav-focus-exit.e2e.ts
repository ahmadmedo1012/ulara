import type { Locator, Page } from '@playwright/test';
import { expect, test } from './fixtures/e2e';

test.use({ reducedMotion: 'reduce' });
test.beforeEach(async ({ context, baseURL }) => {
  const origin = new URL(baseURL!).origin;
  await context.route('**/*', route => new URL(route.request().url()).origin === origin ? route.fallback() : route.abort());
});

for (const height of [844, 320]) {
  test(`Tab out from the public menu reveals the next focus at 390×${height}`, async ({ page }) => {
    await page.setViewportSize({ width: 390, height });
    await page.goto('/help');
    const header = page.getByRole('banner');
    const trigger = header.locator('.w369-nav-burger');
    const panel = header.locator('#p369-mobile-menu');
    const first = panel.getByRole('link', { name: 'الصفحة الرئيسية' });
    const signIn = panel.getByRole('link', { name: 'تسجيل الدخول' });
    const capabilities = page.getByRole('main').getByRole('link', { name: 'سجلّ القدرات', exact: true });

    await trigger.press('Enter');
    await page.keyboard.press('Tab');
    await expect(first).toBeFocused();
    await page.keyboard.press('Shift+Tab');
    await expect(trigger).toBeFocused();
    await expect(trigger).toHaveAttribute('aria-expanded', 'true');
    await page.keyboard.press('Tab');
    await expect(first).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(trigger).toBeFocused();
    await expect(trigger).toHaveAttribute('aria-expanded', 'false');

    await trigger.press('Enter');
    await signIn.focus();
    await page.keyboard.press('Tab');
    await expect(capabilities).toBeFocused();
    await expect(panel).toBeHidden({ timeout: 3_000 });
    await expect(trigger).toHaveAttribute('aria-expanded', 'false');
    await expect.poll(() => capabilities.evaluate((el) => {
      const b = el.getBoundingClientRect();
      return el.contains(document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2));
    })).toBe(true);
    if (process.env.ULARA_PUBLIC_WAVE4_CAPTURES) {
      await page.screenshot({ path: `${process.env.ULARA_PUBLIC_WAVE4_CAPTURES}/nav-${height}.png` });
    }

    await trigger.press('Enter');
    const brand = header.getByRole('link', { name: 'أُلارا — الصفحة الرئيسية' });
    await page.keyboard.press('Shift+Tab');
    await expect(brand).toBeFocused();
    await expect(panel).toBeVisible();
    await page.keyboard.press('Shift+Tab');
    await expect(page.getByRole('link', { name: 'تخطَّ إلى المحتوى' })).toBeFocused();
    await expect(panel).toBeHidden();
  });
}

test('1440px public desktop navigation still follows the normal Tab order', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/help');
  const header = page.getByRole('banner');
  await expect(header.locator('.w369-nav-burger')).toBeHidden();
  await header.getByRole('link', { name: 'أُلارا — الصفحة الرئيسية' }).focus();
  await page.keyboard.press('Tab');
  await expect(header.getByRole('link', { name: 'القدرات', exact: true })).toBeFocused();
  if (process.env.ULARA_PUBLIC_WAVE4_CAPTURES) {
    await page.screenshot({ path: `${process.env.ULARA_PUBLIC_WAVE4_CAPTURES}/nav-desktop.png` });
  }
});

async function tabTo(page: Page, target: Locator) {
  await expect(target).toBeVisible();
  for (let step = 0; step < 24 && !(await target.evaluate(el => el === document.activeElement)); step += 1) {
    await page.keyboard.press('Tab');
  }
  await expect(target).toBeFocused();
}

function viewState(page: Page) {
  return page.evaluate(() => ({ url: location.href, history: history.state, count: history.length, y: window.scrollY }));
}

for (const name of ['أنشئ حسابك', 'تسجيل الدخول']) {
  test(`900 to 901 moves ${name} focus from the menu to the header`, async ({ page }) => {
    await page.setViewportSize({ width: 900, height: 600 });
    await page.goto('/help');
    const header = page.getByRole('banner');
    const trigger = header.getByRole('button', { name: 'فتح القائمة', exact: true });
    const menu = header.locator('#p369-mobile-menu');
    await tabTo(page, trigger);
    await page.keyboard.press('Enter');
    await tabTo(page, menu.getByRole('link', { name, exact: true }));
    const before = await viewState(page);

    await page.setViewportSize({ width: 901, height: 600 });
    const action = header.getByRole('link', { name, exact: true });
    await expect(menu).toBeHidden();
    await expect(action).toHaveCount(1);
    await expect(action).toBeFocused({ timeout: 3_000 });
    await expect(action).toHaveCSS('outline-style', 'solid');
    expect(await viewState(page)).toEqual(before);
    await page.keyboard.press('Tab');
    await expect(name === 'تسجيل الدخول' ? header.getByRole('link', { name: 'أنشئ حسابك', exact: true }) : trigger).toBeFocused();
  });

  test(`901 to 900 moves ${name} focus to the closed menu button`, async ({ page }) => {
    await page.setViewportSize({ width: 901, height: 600 });
    await page.goto('/help');
    const header = page.getByRole('banner');
    const action = header.getByRole('link', { name, exact: true });
    const trigger = header.getByRole('button', { name: 'فتح القائمة', exact: true });
    await tabTo(page, action);
    const before = await viewState(page);

    await page.setViewportSize({ width: 900, height: 600 });
    await expect(action).toHaveCount(0);
    await expect(trigger).toHaveAttribute('aria-expanded', 'false');
    await expect(trigger).toBeFocused({ timeout: 3_000 });
    await expect(trigger).toHaveCSS('outline-style', 'solid');
    expect(await viewState(page)).toEqual(before);
    await page.keyboard.press('Tab');
    await expect(page.getByRole('main').getByRole('link', { name: 'سجلّ القدرات', exact: true })).toBeFocused();
  });
}

test('900 and 901 preserve focus already inside the public page', async ({ page }) => {
  await page.setViewportSize({ width: 900, height: 600 });
  await page.goto('/help');
  const main = page.getByRole('main');
  const search = main.getByRole('searchbox', { name: 'ابحث في الأسئلة الشائعة' });
  await tabTo(page, search);
  for (const width of [901, 900]) {
    const before = await viewState(page);
    await page.setViewportSize({ width, height: 600 });
    // The header changes seats, so the check cannot pass before the resize.
    await expect(page.getByRole('banner').getByRole('link', { name: 'أنشئ حسابك', exact: true })).toHaveCount(width === 901 ? 1 : 0);
    await expect(search).toBeFocused();
    expect(await viewState(page)).toEqual(before);
  }
  await page.keyboard.press('Tab');
  await expect(main.getByRole('button', { name: /^الكل/ })).toBeFocused();
});

test('a queued breakpoint repair does not steal focus after two real pointer inputs', async ({ page }) => {
  await page.setViewportSize({ width: 901, height: 600 });
  await page.goto('/help');
  const header = page.getByRole('banner');
  const register = header.getByRole('link', { name: 'أنشئ حسابك', exact: true });
  await tabTo(page, register);

  // Hold only frames requested in the disappearing anchor's focusout task.
  // Playwright still sends real mouse input while those callbacks are paused.
  const release = await register.evaluateHandle((anchor) => {
    const request = window.requestAnimationFrame;
    const callbacks: FrameRequestCallback[] = [];
    const capture = (event: FocusEvent) => {
      if (event.target !== anchor) return;
      document.removeEventListener('focusout', capture, true);
      window.requestAnimationFrame = (cb) => -callbacks.push(cb);
      setTimeout(() => { window.requestAnimationFrame = request; }, 0);
    };
    document.addEventListener('focusout', capture, true);
    return () => new Promise<void>(resolve => request.call(window, (time) => {
      for (const cb of callbacks) cb(time);
      resolve();
    }));
  });

  await page.setViewportSize({ width: 900, height: 600 });
  await expect(register).toHaveCount(0);
  await expect(page.locator('body')).toBeFocused({ timeout: 3_000 });
  const main = page.getByRole('main');
  const category = main.getByRole('button', { name: /^الكل/ });
  await category.click();
  await expect(category).toBeFocused();
  await page.locator('footer .w369-footer-note').click();
  await expect(page.locator('body')).toBeFocused({ timeout: 3_000 });
  await release.evaluate(fn => fn());
  await expect(page.locator('body')).toBeFocused({ timeout: 3_000 });
  await expect(header.getByRole('button', { name: 'فتح القائمة', exact: true })).toHaveAttribute('aria-expanded', 'false');
});
