import { expect, test } from './fixtures/e2e';
import type { Locator, Page } from '@playwright/test';
import { NAV_BY_ROLE, ROLE_HOME } from '../../src/lib/nav';
import { themeStorageJson } from './fixtures/mock-transport';

const openName = 'فتح القائمة';
const sectionsName = 'كل الأقسام';
const searchName = 'البحث والأوامر';
const paletteName = 'لوحة الأوامر والبحث';
const mainNav = 'القائمة الرئيسية';
const roleCounts = { STUDENT: 34, TEACHER: 23, ADMIN: 14, QUALITY: 14, OWNER: 17 } as const;

const links = (loc: Locator) => loc.getByRole('link').evaluateAll(els => els.map(e => e.getAttribute('href')).sort());
const marker = (page: Page) => page.evaluate(() => (history.state?.ularaOverlay as string | undefined) ?? null);

async function requireTarget(loc: Locator) {
  await expect(loc).toBeVisible();
  const result = await loc.evaluate(el => {
    const r = el.getBoundingClientRect();
    return { width: r.width, height: r.height, top: r.top, bottom: r.bottom, viewport: innerHeight,
      hit: el.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)) };
  });
  expect(result.width).toBeGreaterThanOrEqual(44);
  expect(result.height).toBeGreaterThanOrEqual(44);
  expect(result.top).toBeGreaterThanOrEqual(0);
  expect(result.bottom).toBeLessThanOrEqual(result.viewport);
  expect(result.hit).toBe(true);
  return result;
}

for (const role of Object.keys(roleCounts) as (keyof typeof roleCounts)[]) {
  test.describe(`${role} role drawer`, () => {
    test.use({ e2eRole: role, hasTouch: true, reducedMotion: 'reduce' });
    test('one launcher, complete original role destinations and independent actions', async ({ page }, info) => {
      await page.setViewportSize({ width: role === 'STUDENT' ? 641 : 740, height: role === 'STUDENT' ? 244 : 320 });
      await page.goto(ROLE_HOME[role]);
      const banner = page.getByRole('banner');
      const launcher = banner.getByRole('button', { name: openName, exact: true });
      await expect(launcher).toHaveCount(1);
      await expect(banner.getByRole('button', { name: 'القائمة الكاملة' })).toHaveCount(0);
      await expect(banner.getByRole('button', { name: searchName })).toBeVisible();
      await expect(banner.getByRole('button', { name: /غير مقروء.*2/ })).toBeVisible();
      await expect(banner.getByRole('button', { name: /ملف المستخدم/ })).toBeVisible();
      const before = await banner.ariaSnapshot();
      await launcher.press('Enter');
      const drawer = page.getByRole('navigation', { name: mainNav, exact: true });
      await expect(drawer.getByRole('button', { name: 'إغلاق القائمة', exact: true })).toBeFocused();
      expect(await page.locator('main').evaluate(e => (e as HTMLElement).inert)).toBe(true);
      const all = drawer.getByRole('button', { name: sectionsName, exact: true });
      const search = drawer.getByRole('button', { name: searchName });
      const actionTargets = [await requireTarget(all), await requireTarget(search)];
      await expect(drawer.getByRole('radiogroup', { name: 'السمة' })).toBeVisible();
      await expect(drawer.getByRole('button', { name: 'إعادة عرض الجولة' })).toBeVisible();
      await all.press('Enter');
      const index = page.getByRole('navigation', { name: sectionsName, exact: true });
      await expect(index.getByRole('button', { name: searchName })).toBeFocused();
      const actual = await links(index);
      expect(actual).toHaveLength(roleCounts[role]);
      expect(actual).toEqual(NAV_BY_ROLE[role].flatMap(g => g.items.map(item => item.to)).sort());
      expect(new Set(actual).size).toBe(actual.length);
      await expect(index.getByRole('button', { name: 'الرجوع إلى القائمة' })).toBeVisible();
      await expect(page.getByRole('navigation', { name: mainNav, exact: true })).toHaveCount(0);
      await page.screenshot({ path: info.outputPath('sections.png'), animations: 'disabled' });
      await page.keyboard.press('Escape');
      await expect(all).toBeFocused();
      await page.keyboard.press('Escape');
      await expect(launcher).toBeFocused();
      await expect(drawer).toHaveCount(0);
      expect(await page.locator('#app-primary-navigation').evaluate(e => (e as HTMLElement).inert)).toBe(true);
      expect(await banner.ariaSnapshot()).toBe(before);
      await info.attach('role', { body: JSON.stringify({ role, before, actual, actionTargets }), contentType: 'application/json' });
    });
  });
}

test.describe('student nested launcher', () => {
  test.use({ e2eRole: 'STUDENT', hasTouch: true });
  async function stack(page: Page) {
    await page.setViewportSize({ width: 740, height: 320 });
    await page.goto('/student/dashboard');
    const launcher = page.getByRole('banner').getByRole('button', { name: openName, exact: true });
    await launcher.press('Enter');
    const drawer = page.getByRole('navigation', { name: mainNav, exact: true });
    const all = drawer.getByRole('button', { name: sectionsName, exact: true });
    await all.press('Enter');
    const index = page.getByRole('navigation', { name: sectionsName, exact: true });
    const search = index.getByRole('button', { name: searchName });
    await expect(search).toBeFocused();
    return { launcher, drawer, index, search, all };
  }
  for (const via of ['Escape', 'Back'] as const) {
    test(`drawer → index → palette closes one step via ${via}, with exact focus`, async ({ page }, info) => {
      const { launcher, drawer, index, search, all } = await stack(page);
      await search.press('Enter');
      const palette = page.getByRole('dialog', { name: paletteName });
      const input = palette.getByRole('combobox');
      await expect(input).toBeFocused();
      expect(await page.locator('#app-primary-navigation').evaluate(e => (e as HTMLElement).inert)).toBe(true);
      await expect(index).toHaveCount(0);
      await expect(page.getByRole('banner')).toHaveCount(0);
      await expect.poll(async () => (await input.evaluate(el => {
        const r = el.getBoundingClientRect(); return el.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2));
      }))).toBe(true);
      const paletteAx = await palette.ariaSnapshot();
      await page.keyboard.press('Shift+Tab');
      expect(await palette.evaluate(el => el.contains(document.activeElement))).toBe(true);
      const close = async () => { if (via === 'Escape') await page.keyboard.press('Escape'); else await page.goBack(); };
      await close();
      await expect(search).toBeFocused();
      await expect(palette).toHaveCount(0);
      expect(await page.locator('#app-primary-navigation').evaluate(e => (e as HTMLElement).inert)).toBe(false);
      const indexAx = await index.ariaSnapshot();
      await close();
      await expect(all).toBeFocused();
      await expect(index).toHaveCount(0);
      await close();
      await expect(launcher).toBeFocused();
      await expect(drawer).toHaveCount(0);
      await expect.poll(() => marker(page)).toBe(null);
      await expect(page).toHaveURL(/\/student\/dashboard$/);
      await info.attach('nested-focus', { body: JSON.stringify({ via, paletteAx, indexAx }), contentType: 'application/json' });
    });
  }
  test('the same exiting palette can reopen immediately from independent topbar Search', async ({ page }) => {
    const { launcher, search, all } = await stack(page);
    // Keep the real exit portal mounted long enough to make DOM reuse a
    // test precondition rather than depending on machine scheduling: the steps
    // between closing and reopening have taken over 3s on a loaded runner.
    await page.addStyleTag({ content: '.cmd-palette-overlay[data-closing] { animation-duration: 20s !important; }' });
    await page.locator('html').evaluate(el => el.style.setProperty('--motion-duration-short', '20000ms'));
    await search.press('Enter');
    const overlay = page.locator('.cmd-palette-overlay');
    await overlay.evaluate(el => el.setAttribute('data-reuse-proof', 'original'));
    const palette = page.getByRole('dialog', { name: paletteName });
    await expect(palette.getByRole('combobox')).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(search).toBeFocused();
    await expect(overlay).toHaveAttribute('inert', '');
    await expect(palette).toHaveCount(0);
    await page.keyboard.press('Escape');
    await expect(all).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(launcher).toBeFocused();
    const topSearch = page.getByRole('banner').getByRole('button', { name: searchName });
    await topSearch.press('Enter');
    await expect(overlay).toHaveAttribute('data-reuse-proof', 'original');
    await expect(overlay).not.toHaveAttribute('inert');
    await expect(overlay).not.toHaveAttribute('data-over-role-drawer');
    await expect(palette.getByRole('combobox')).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(topSearch).toBeFocused();
  });
  for (const via of ['close button', 'backdrop'] as const) {
    test(`dismissing the entire index through the ${via} leaves no history marker`, async ({ page }) => {
      const { launcher, index } = await stack(page);
      if (via === 'close button') {
        await index.getByRole('button', { name: 'إغلاق القائمة', exact: true }).press('Enter');
      } else {
        await page.locator('.sidebar-backdrop').click({ position: { x: 10, y: 160 } });
      }
      await expect(launcher).toBeFocused();
      await expect(index).toHaveCount(0);
      await expect.poll(() => marker(page), { timeout: 1200 }).toBe(null);
    });
  }
  test('selecting a nested index destination and a palette result consumes the overlay-only Back steps', async ({ page }) => {
    const { index } = await stack(page);
    await index.getByRole('link', { name: 'الجدول الدراسي' }).press('Enter');
    const schedule = NAV_BY_ROLE.STUDENT.flatMap(g => g.items).find(item => item.label === 'الجدول الدراسي')!.to;
    await expect(page).toHaveURL(new RegExp(`${schedule}$`));
    await expect.poll(() => marker(page)).toBe(null);
    await page.goBack();
    await expect(page).toHaveURL(/\/student\/dashboard$/);
    await expect.poll(() => marker(page)).toBe(null);
    await page.goForward();
    await expect(page).toHaveURL(new RegExp(`${schedule}$`));
    await expect.poll(() => marker(page)).toBe(null);
    await expect(page.getByRole('dialog', { name: paletteName })).toHaveCount(0);
    await page.goBack();
    await expect(page).toHaveURL(/\/student\/dashboard$/);
    await expect.poll(() => marker(page)).toBe(null);
    const { search } = await stack(page);
    await search.press('Enter');
    const palette = page.getByRole('dialog', { name: paletteName });
    await expect(palette.getByRole('combobox')).toBeFocused();
    await palette.getByRole('combobox').fill('الجدول الدراسي');
    await palette.getByRole('option', { name: 'الجدول الدراسي', exact: true }).click();
    await expect(page).toHaveURL(new RegExp(`${schedule}$`));
    await expect.poll(() => marker(page)).toBe(null);
    await page.goBack();
    await expect(page).toHaveURL(/\/student\/dashboard$/);
    await expect.poll(() => marker(page)).toBe(null);
    await page.goForward();
    await expect(page).toHaveURL(new RegExp(`${schedule}$`));
    await expect.poll(() => marker(page)).toBe(null);
    await expect(page.getByRole('dialog', { name: paletteName })).toHaveCount(0);
    await page.goBack();
    await expect(page).toHaveURL(/\/student\/dashboard$/);
    await expect.poll(() => marker(page)).toBe(null);
    await expect(page.getByRole('banner').getByRole('button', { name: openName, exact: true })).toBeVisible();
  });
  test('drawer tour and nested feedback hand off to the original dialogs; header doors stay independent', async ({ page }) => {
    await page.setViewportSize({ width: 740, height: 320 });
    await page.goto('/student/dashboard');
    const banner = page.getByRole('banner');
    const launcher = banner.getByRole('button', { name: openName, exact: true });
    const topSearch = banner.getByRole('button', { name: searchName });
    const bell = banner.getByRole('button', { name: /غير مقروء.*2/ });
    const account = banner.getByRole('button', { name: /ملف المستخدم/ });
    await topSearch.press('Enter');
    const palette = page.getByRole('dialog', { name: paletteName });
    await expect(palette.getByRole('combobox')).toBeFocused();
    await expect(page.locator('.cmd-palette-overlay')).not.toHaveAttribute('data-over-role-drawer');
    await page.keyboard.press('Escape');
    await expect(topSearch).toBeFocused();
    await bell.press('Enter');
    await expect(page.getByRole('dialog', { name: 'الإشعارات' })).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(bell).toBeFocused();
    await account.press('Enter');
    await expect(page.getByRole('menu', { name: 'قائمة حساب المستخدم' })).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(account).toBeFocused();

    await launcher.press('Enter');
    const drawer = page.getByRole('navigation', { name: mainNav, exact: true });
    await drawer.getByRole('radio', { name: 'فاتح' }).click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
    await drawer.getByRole('button', { name: 'إعادة عرض الجولة' }).press('Enter');
    const tour = page.getByRole('dialog').filter({ has: page.locator('.onboarding-flow') });
    await expect(tour).toBeVisible();
    await expect(drawer).toHaveCount(0);
    expect(await tour.evaluate(el => el.contains(document.activeElement))).toBe(true);
    await page.keyboard.press('Escape');
    await expect(launcher).toBeFocused();
    await expect.poll(() => marker(page)).toBe(null);

    const { search } = await stack(page);
    await search.press('Enter');
    await palette.getByRole('combobox').fill('أبلغ عن مشكلة');
    await palette.getByRole('option', { name: 'أبلغ عن مشكلة أو اقترح' }).click();
    const feedback = page.getByRole('dialog', { name: 'تغذية راجعة' });
    await expect(feedback).toBeVisible();
    await expect(palette).toHaveCount(0);
    await expect(drawer).toHaveCount(0);
    await page.keyboard.press('Escape');
    await expect(launcher).toBeFocused();
    await expect.poll(() => marker(page)).toBe(null);
  });
  test('resize out of nested palette does not leave a ghost drawer or change desktop controls', async ({ page }) => {
    const prior = NAV_BY_ROLE.STUDENT.flatMap(g => g.items).find(item => item.label === 'الجدول الدراسي')!.to;
    await page.goto(prior);
    const { search } = await stack(page);
    await search.press('Enter');
    await expect(page.getByRole('dialog', { name: paletteName }).getByRole('combobox')).toBeFocused();
    await page.setViewportSize({ width: 1440, height: 900 });
    const banner = page.getByRole('banner');
    await expect(banner.getByRole('button', { name: 'القائمة الكاملة' })).toBeVisible();
    await expect(banner.getByRole('button', { name: openName, exact: true })).toHaveCount(0);
    await expect(page.getByRole('dialog', { name: paletteName })).toHaveCount(0);
    await expect.poll(() => marker(page)).toBe(null);
    await expect(page.getByRole('navigation', { name: mainNav, exact: true })).toBeVisible();
    await banner.getByRole('button', { name: 'القائمة الكاملة' }).press('Enter');
    await expect(page.getByRole('dialog', { name: 'القائمة', exact: true })).toBeVisible();
    await page.keyboard.press('Escape');
    await page.setViewportSize({ width: 740, height: 320 });
    await expect(banner.getByRole('button', { name: openName, exact: true })).toBeVisible();
    await expect(page.getByRole('navigation', { name: mainNav, exact: true })).toHaveCount(0);
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await page.goBack();
    await expect(page).toHaveURL(new RegExp(`${prior}$`));
    await expect.poll(() => marker(page)).toBe(null);
    await page.goForward();
    await expect(page).toHaveURL(/\/student\/dashboard$/);
    await expect.poll(() => marker(page)).toBe(null);
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(page.getByRole('navigation', { name: mainNav, exact: true })).toHaveCount(0);
  });
  test('real browser Back closes the index during nested palette exit', async ({ page }, info) => {
    const { launcher, all, search, index } = await stack(page);
    const indexMarker = await marker(page);
    expect(indexMarker).not.toBe(null);
    await search.press('Enter');
    const palette = page.getByRole('dialog', { name: paletteName });
    await expect(palette.getByRole('combobox')).toBeFocused();
    const paletteMarker = await marker(page);
    expect(paletteMarker).not.toBe(indexMarker);
    // The Escape-triggered marker consume is a real browser pop. Observe
    // that exact pop and invoke native Back in the same handler turn.
    // No timer, transient style override or delay before the second Back.
    await page.evaluate(({ indexMarker }) => {
      const root = document.documentElement;
      const onPop = (evt: PopStateEvent) => {
        if (evt.state?.ularaOverlay !== indexMarker) return;
        window.removeEventListener('popstate', onPop);
        const fading = document.querySelector<HTMLElement>('.cmd-palette-overlay[data-closing]');
        root.dataset.exitBackProof = JSON.stringify({ mounted: !!fading, inert: fading?.inert,
          hidden: fading?.getAttribute('aria-hidden'), focus: document.activeElement?.textContent?.trim() });
        window.history.back();
      };
      window.addEventListener('popstate', onPop);
    }, { indexMarker });
    await page.keyboard.press('Escape');
    await expect(all).toBeFocused();
    const proof = JSON.parse(await page.locator('html').getAttribute('data-exit-back-proof') || '{}');
    expect(proof).toMatchObject({ mounted: true, inert: true, hidden: 'true', focus: searchName });
    expect(await marker(page)).not.toBe(indexMarker);
    await expect(index).toHaveCount(0);
    await expect(palette).toHaveCount(0);
    await page.goBack();
    await expect(launcher).toBeFocused();
    await expect.poll(() => marker(page)).toBe(null);
    await info.attach('back-during-palette-exit', { body: JSON.stringify(proof), contentType: 'application/json' });
  });
});

for (const theme of ['light', 'dark'] as const) {
  test.describe(`${theme} mobile shell`, () => {
    test.use({ e2eRole: 'STUDENT', hasTouch: true, reducedMotion: 'reduce' });
    test('first-screen 44px launcher and controls across 320, 360, 390, 430 and 740', async ({ page }, info) => {
      await page.addInitScript(json => localStorage.setItem('ulara-theme', json), themeStorageJson(theme));
      for (const [width, height] of [[320, 720], [360, 800], [390, 844], [430, 932], [740, 320]] as const) {
        await page.setViewportSize({ width, height });
        await page.goto('/student/dashboard');
        const banner = page.getByRole('banner');
        const launcher = banner.getByRole('button', { name: openName, exact: true });
        await expect(banner.getByRole('button', { name: 'القائمة الكاملة' })).toHaveCount(0);
        for (const control of [launcher, banner.getByRole('button', { name: searchName }), banner.getByRole('button', { name: /غير مقروء.*2/ }), banner.getByRole('button', { name: /ملف المستخدم/ })]) {
          await requireTarget(control);
        }
        await page.screenshot({ path: info.outputPath(`closed-${width}.png`), animations: 'disabled' });
        await launcher.press('Enter');
        const drawer = page.getByRole('navigation', { name: mainNav, exact: true });
        await requireTarget(drawer.getByRole('button', { name: sectionsName, exact: true }));
        await requireTarget(drawer.getByRole('button', { name: searchName }));
        await page.screenshot({ path: info.outputPath(`open-${width}.png`), animations: 'disabled' });
        await page.keyboard.press('Escape');
        await expect(launcher).toBeFocused();
      }
    });
  });
}
