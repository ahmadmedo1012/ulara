import type { Locator, Page } from '@playwright/test';
import { expect, test } from './fixtures/e2e';

const sizes = [[320, 720], [360, 800], [390, 844], [430, 932], [740, 320]] as const;
const safeArea = { top: 28, left: 42, right: 54, bottom: 31 };
const nav = (page: Page) => page.getByRole('banner');
const menu = (page: Page) => page.getByRole('dialog', { name: 'أُلارا' });
const burger = (page: Page) => nav(page).getByRole('button', { name: 'فتح القائمة' });
const name = 'أُلارا، الصفحة الرئيسية';
const contactHeading = (page: Page) => page.getByRole('heading', { name: 'تواصل معنا', exact: true });
const twoFrames = (page: Page) => page.evaluate(() => new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))));

// Match the built local fixture without depending on outside assets.
test.beforeEach(async ({ context }) => {
  const origin = new URL(process.env.ULARA_E2E_BASE_URL ?? 'http://localhost:5173').origin;
  await context.route('**/*', route => new URL(route.request().url()).origin === origin ? route.fallback() : route.abort());
});

async function tabTo(page: Page, el: Locator, limit = 15) {
  for (let i = 0; i < limit && !(await el.evaluate(e => document.activeElement === e)); i += 1) await page.keyboard.press('Tab');
  await expect(el).toBeFocused();
}

async function frame(page: Page) {
  return nav(page).evaluate(el => {
    const r = el.getBoundingClientRect();
    // The fixed frame fills the visible Terminal root; Chromium may reserve a scrollbar.
    return { x: r.x, y: r.y, height: r.height, bottom: r.bottom, width: r.width, contentWidth: el.closest<HTMLElement>('.terminal-home')!.clientWidth, position: getComputedStyle(el).position };
  });
}

async function phoneTargets(page: Page, edges = { top: 0, left: 0, right: 0 }) {
  const cta = nav(page).getByRole('link', { name: 'ابدأ الآن', exact: true });
  const logo = nav(page).getByRole('link', { name, exact: true });
  await expect(logo).toHaveAttribute('href', '/');
  await expect(cta).toHaveAttribute('href', '/auth/register');
  await expect(burger(page)).toHaveAttribute('aria-haspopup', 'dialog');
  for (const locator of [logo, cta, burger(page)]) {
    await expect(locator).toBeInViewport({ ratio: 1 });
    const geometry = await locator.evaluate((el, e) => {
      const r = el.getBoundingClientRect();
      const w = el.closest<HTMLElement>('.terminal-home')!.clientWidth;
      const h = el.closest('.tl-header')!.getBoundingClientRect();
      const hit = [[r.left+4,r.top+4],[r.right-4,r.top+4],[r.left+4,r.bottom-4],[r.right-4,r.bottom-4],[r.left+r.width/2,r.top+r.height/2]]
        .every(([x,y]) => el.contains(document.elementFromPoint(x!,y!)));
      return { width: r.width, height: r.height, safe: r.top >= e.top && r.left >= e.left && r.right <= w-e.right && r.bottom <= h.bottom, hit };
    }, edges);
    expect(geometry.width).toBeGreaterThanOrEqual(44);
    expect(geometry.height).toBeGreaterThanOrEqual(44);
    expect(geometry.safe && geometry.hit).toBe(true);
  }
}

async function lock(page: Page) {
  return page.evaluate(() => document.body.classList.contains('ula-scroll-locked') || document.documentElement.classList.contains('ula-scroll-locked'));
}

for (const theme of ['light', 'dark'] as const) {
  test.describe(`Terminal phone frame (${theme})`, () => {
    test.use({ themeSeed: theme, reducedMotion: 'reduce' });
    for (const [width, height] of sizes) {
      test(`${width}×${height} retains its closed and native-dialog controls`, async ({ page, browserName, context }, info) => {
        await page.setViewportSize({ width, height });
        await page.goto('/');
        await expect(page.getByRole('main').getByRole('heading', { level: 1 })).toBeVisible();
        await page.evaluate(() => document.fonts.ready);
        await expect(nav(page)).toHaveAttribute('data-tone', 'dark');
        const f = await frame(page);
        expect(f).toEqual({x:0, y:0, height:69, bottom:69, width:f.contentWidth, contentWidth:f.contentWidth, position:'fixed'});
        await phoneTargets(page);
        await expect(menu(page)).toHaveCount(0);
        const ax = browserName === 'chromium' ? await context.newCDPSession(page) : undefined;
        await ax?.send('Accessibility.enable');
        const exposed = async () => {
          const nodes = (await ax?.send('Accessibility.getFullAXTree'))?.nodes.filter(node => !node.ignored) ?? [];
          return {
            dialog: nodes.some(node => node.role?.value === 'dialog' && node.name?.value === 'أُلارا'),
            brand: nodes.some(node => node.role?.value === 'link' && node.name?.value === name),
          };
        };
        if (ax) expect(await exposed()).toEqual({ dialog: false, brand: true });
        await page.screenshot({path:info.outputPath(`terminal-${width}-${theme}-closed.png`),animations:'disabled'});
        await tabTo(page, burger(page));
        await page.keyboard.press('Enter');
        await expect(menu(page)).toBeVisible();
        await expect(menu(page).getByRole('button', { name: 'إغلاق القائمة' })).toBeFocused();
        await expect.poll(() => lock(page)).toBe(true);
        expect(await menu(page).evaluate(el => el.matches(':modal'))).toBe(true);
        if (ax) expect(await exposed()).toEqual({ dialog: true, brand: false });
        await expect(menu(page).getByRole('link', { name: 'ابدأ الآن', exact: true })).toHaveAttribute('href','/auth/register');
        await expect(menu(page).getByRole('link', { name:'تسجيل الدخول',exact:true })).toHaveAttribute('href','/auth');
        await info.attach('open-dialog-ax', { body: await menu(page).ariaSnapshot(), contentType:'text/plain' });
        await page.screenshot({path:info.outputPath(`terminal-${width}-${theme}-dialog.png`),animations:'disabled'});
        await page.keyboard.press('Escape');
        await expect(menu(page)).toHaveCount(0);
        await expect(burger(page)).toBeFocused();
        await expect.poll(() => lock(page)).toBe(false);
        await expect(nav(page).getByRole('link', { name })).toBeVisible();
        if (ax) expect(await exposed()).toEqual({ dialog: false, brand: true });
      });
    }
  });
}

test('narrow asymmetric safe areas and 200% root-size proxy retain all actual targets', async ({ browserName, page, context }, info) => {
  test.skip(browserName !== 'chromium', 'Asymmetric insets require Chromium CDP');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setViewportSize({ width: 320, height: 720 });
  const client = await context.newCDPSession(page);
  await client.send('Emulation.setSafeAreaInsetsOverride', { insets: safeArea });
  await page.goto('/');
  await expect(nav(page)).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
  expect((await frame(page)).height).toBe(97);
  await phoneTargets(page, safeArea);
  await page.screenshot({path:info.outputPath('terminal-320-asymmetric.png'),animations:'disabled'});
  await page.addStyleTag({ content: 'html:has(.terminal-home) { font-size: 200% !important }' });
  await expect.poll(async () => (await frame(page)).height).toBeGreaterThan(97);
  await phoneTargets(page, safeArea);
  await page.screenshot({path:info.outputPath('terminal-320-asymmetric-root200.png'),animations:'disabled'});
  await tabTo(page, burger(page));
  await page.keyboard.press('Enter');
  await expect(menu(page).getByRole('button', { name: 'إغلاق القائمة' })).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(burger(page)).toBeFocused();
  await expect.poll(() => lock(page)).toBe(false);
});

test('tall top safe area keeps the visible hero markers below the fixed phone frame', async ({ browserName, context, page }, info) => {
  test.skip(browserName !== 'chromium', 'Asymmetric insets require Chromium CDP');
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.setViewportSize({ width: 900, height: 800 });
  const client = await context.newCDPSession(page);
  await client.send('Emulation.setSafeAreaInsetsOverride', { insets:{ ...safeArea, top:60 } });
  await page.goto('/');
  const labels = page.locator('.tl-hero-coordinate');
  await expect(labels).toBeVisible();
  const f = await frame(page);
  expect(f.height).toBe(129);
  const rect = await labels.boundingBox();
  expect(rect!.y - f.bottom).toBe(26);
  await phoneTargets(page, { ...safeArea, top:60 });
  await page.screenshot({path:info.outputPath('terminal-900-tall-inset-markers.png'),animations:'disabled'});
});

for (const reducedMotion of ['reduce', 'no-preference'] as const) {
  test(`native #contact selection, next Tab and Back at short landscape (${reducedMotion})`, async ({ page, context, browserName }, info) => {
    await page.emulateMedia({ reducedMotion });
    await page.setViewportSize({ width:740, height:320 });
    if (browserName === 'chromium') {
      const client = await context.newCDPSession(page);
      await client.send('Emulation.setSafeAreaInsetsOverride', { insets: safeArea });
    }
    await page.goto('/');
    await expect(nav(page)).toBeVisible();
    await page.evaluate(() => document.fonts.ready);
    await tabTo(page, burger(page));
    await page.keyboard.press('Enter');
    const contactLink = menu(page).getByRole('link', { name: 'تواصل معنا', exact: true });
    await tabTo(page, contactLink);
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/#contact$/);
    await expect(menu(page)).toHaveCount(0);
    await expect.poll(() => lock(page)).toBe(false);
    const anchor = () => contactHeading(page).evaluate(el => ({ top:el.getBoundingClientRect().top, chrome:document.querySelector('.tl-header')!.getBoundingClientRect().bottom, viewport:innerHeight }));
    await expect.poll(async () => { const h = await anchor(); return h.top >= h.chrome && h.top < h.viewport; }).toBe(true);
    const landed = await anchor();
    await page.screenshot({path:info.outputPath(`terminal-contact-${reducedMotion}-anchor.png`),animations:'disabled'});
    await page.keyboard.press('Tab');
    const chip = page.locator('#contact').getByRole('button', { name:'جلسة تعريف بالمنصّة', exact:true });
    await expect(chip).toBeFocused();
    await expect(chip).toBeInViewport({ ratio: 1 });
    await page.goBack();
    await expect(page).toHaveURL(/\/$/);
    await expect(menu(page)).toHaveCount(0);
    await expect.poll(() => lock(page)).toBe(false);
    await twoFrames(page);
    const back = await page.evaluate(() => ({scroll:scrollY,active:(document.activeElement as HTMLElement)?.className}));
    await info.attach('anchor-round-trip', {body:JSON.stringify({landed,back}),contentType:'application/json'});
  });
}

test('frame keeps section tones and the 900/901 and 1023/1024 ownership partitions', async ({ page }, info) => {
  await page.emulateMedia({ reducedMotion:'reduce' });
  await page.setViewportSize({ width:900, height:800 });
  await page.goto('/');
  await expect(nav(page)).toHaveAttribute('data-tone','dark');
  for (const [section,tone] of [['S2','light'], ['S4','dark'], ['S9','light']] as const) {
    await page.locator(`[data-terminal-section="${section}"]`).evaluate(el => window.scrollTo(0, scrollY+el.getBoundingClientRect().top+30));
    await expect(nav(page)).toHaveAttribute('data-tone',tone);
    await page.screenshot({ path:info.outputPath(`terminal-900-${section}-${tone}.png`), animations:'disabled' });
  }
  await page.evaluate(() => window.scrollTo(0,0));
  for (const [width,height,x,y,w,min] of [[900,800,0,0,0,69],[901,800,133.5,33,624,64],[1023,800,194.5,33,624,64],[1024,800,54,46,906,78]] as const) {
    await page.setViewportSize({ width,height });
    await twoFrames(page);
    const f=await frame(page);
    expect(f).toEqual({ x, y, width:w || f.contentWidth, height:min, bottom:y+min, contentWidth:f.contentWidth, position:'fixed' });
    if (width < 1024) {
      await expect(burger(page)).toBeVisible();
      await expect(nav(page).getByRole('navigation')).toHaveCount(0);
    } else {
      await expect(burger(page)).toHaveCount(0);
      await expect(nav(page).getByRole('navigation')).toBeVisible();
      await expect(nav(page).getByRole('link', { name:'تواصل معنا', exact:true })).toBeVisible();
    }
  }
  await page.setViewportSize({width:1023,height:800});
  await burger(page).click();
  await expect(menu(page).getByRole('button',{name:'إغلاق القائمة'})).toBeFocused();
  await expect.poll(() => lock(page)).toBe(true);
  await page.setViewportSize({width:1024,height:800});
  await expect(menu(page)).toHaveCount(0);
  await expect.poll(() => lock(page)).toBe(false);
});
