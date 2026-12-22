import { expect, test } from './fixtures/e2e';
import type { Locator, Page } from '@playwright/test';
import { VALID_LOGIN } from './fixtures/api-fixtures';

// Keep the local comparison independent of CDN fonts/images and any
// production service. The fixture transport still owns same-origin API.
test.beforeEach(async ({ context }) => {
  const origin = new URL(process.env.ULARA_E2E_BASE_URL ?? 'http://localhost:5173').origin;
  await context.route('**/*', route => new URL(route.request().url()).origin === origin ? route.fallback() : route.abort());
});

const sizes = [[320,720],[360,800],[390,844],[430,932],[740,320]] as const;
const routes = ['/auth','/auth/register','/capabilities','/legal/privacy'] as const;
const mobileLinks = ['/', '/capabilities', '/colleges', '/campus', '/competitions', '/app', '/help', '/about', '/contact', '/auth/register', '/auth'];
const nav = (page: Page) => page.locator('header.p369-nav');
const menu = (page: Page) => nav(page).locator('#p369-mobile-menu');
const burger = (page: Page) => nav(page).locator('.w369-nav-burger');
const mainHeading = (page: Page) => page.getByRole('heading', { level: 1 }).first();
const rect = (loc: Locator) => loc.evaluate(el => {
  const r = el.getBoundingClientRect();
  return { x: r.x, y: r.y, w: r.width, h: r.height, right: r.right, bottom: r.bottom };
});
const frame = async (page: Page) => ({ header: await rect(nav(page)), brand: await rect(nav(page).locator('.w369-brand')), burger: await rect(burger(page)) });
// The existing open auth demo panel intercepts Escape at document
// capture phase. Close it by its own control before testing menu Escape.
async function closeAuthDemo(page: Page) {
  const collapse = page.getByRole('button', {name:'إخفاء لوحة الحسابات'});
  if (await collapse.isVisible()) await collapse.click();
}
const twoFrames = (page: Page) => page.evaluate(() => new Promise<void>(r => requestAnimationFrame(() => requestAnimationFrame(() => r()))));

async function target(loc: Locator) {
  await expect(loc).toBeVisible();
  const r = await rect(loc);
  expect(r.w).toBeGreaterThanOrEqual(44);
  expect(r.h).toBeGreaterThanOrEqual(44);
}

for (const theme of ['light','dark'] as const) {
  test.describe(`PublicShell mobile frame (${theme})`, () => {
    test.use({ themeSeed: theme, reducedMotion: 'reduce' });
    for (const [width,height] of sizes) {
      test(`${width}×${height}: same frame geometry across presentations and auth/legal`, async ({page}, info) => {
        await page.setViewportSize({width,height});
        let standard: number[] | undefined;
        for (const path of routes) {
          await test.step(`${width}×${height} ${path}`, async () => {
            await page.goto(path);
            await expect(mainHeading(page)).toBeVisible();
            await page.evaluate(() => document.fonts.ready.then(() => true));
            await target(burger(page));
            await target(nav(page).locator('.w369-brand'));
            const f = await frame(page);
            expect(f.header.x).toBe(0);
            expect(f.header.y).toBe(0);
            expect(await nav(page).evaluate(el => getComputedStyle(el).position)).toBe('sticky');
            // Some reading sheets reserve a real browser scrollbar. Match
            // the content viewport and logical gutters, not its width loss.
            expect(f.header.w).toBe(await nav(page).evaluate(el => el.parentElement!.clientWidth));
            const geometry = [f.header.h, f.brand.y, f.brand.h, f.header.right-f.brand.right, f.burger.x-f.header.x, f.burger.y, f.burger.h];
            if (standard) expect(geometry).toEqual(standard);
            else standard = geometry;
            if (path === '/auth' || path === '/capabilities') {
              if (path === '/auth') await closeAuthDemo(page);
              const slug = path.slice(1);
              await page.screenshot({path: info.outputPath(`${slug}-${width}-closed.png`), animations:'disabled'});
              await burger(page).press('Enter');
              await expect(menu(page)).toBeVisible();
              expect(await frame(page)).toEqual(f);
              const first = menu(page).getByRole('link',{name:'الصفحة الرئيسية'});
              await page.keyboard.press('Tab');
              await expect(first).toBeFocused();
              expect(await first.evaluate(el => el.matches(':focus-visible'))).toBe(true);
              const addresses = await menu(page).getByRole('link').evaluateAll(els => els.map(e => e.getAttribute('href')));
              expect(addresses).toEqual(mobileLinks);
              await expect(menu(page).getByRole('radiogroup',{name:'السمة'})).toBeVisible();
              const targets = await menu(page).locator('a,button[role=radio]').evaluateAll(els => els.map(el => {
                const r = el.getBoundingClientRect(); return { w:r.width, h:r.height };
              }));
              expect(targets).toHaveLength(mobileLinks.length + 3);
              expect(targets.every(r => r.w >= 44 && r.h >= 44)).toBe(true);
              if(path==='/capabilities') await expect(menu(page).getByRole('link',{name:'القدرات'})).toHaveAttribute('aria-current','page');
              await page.screenshot({path: info.outputPath(`${slug}-${width}-open.png`), animations:'disabled'});
              await info.attach(`${slug}-${width}-ax`,{body:await menu(page).ariaSnapshot(),contentType:'text/plain'});
              await page.keyboard.press('Escape');
              await expect(burger(page)).toBeFocused();
              await expect(menu(page).getByRole('link')).toHaveCount(0);
              await expect(burger(page)).toHaveAttribute('aria-expanded','false');
            }
          });
        }
      });
    }

    test('boundary keeps exactly the existing visible public menu/action partition', async ({page}, info) => {
      for (const path of ['/capabilities','/auth'] as const) {
        await page.goto(path);
        await expect(mainHeading(page)).toBeVisible();
        if (path === '/auth') await closeAuthDemo(page);
        for (const width of [900,901,1023,1024,1100,1101,1440]) {
          await page.setViewportSize({width,height:800});
          const direct = nav(page).locator('.w369-nav-actions');
          const links = nav(page).locator('.p369-nav-links');
          if (width <= 1100) {
            await expect(burger(page)).toBeVisible();
            await expect(links).toBeHidden();
            await burger(page).press('Enter');
            await expect(menu(page).getByRole('link',{name:'المساعدة'})).toBeVisible();
            if (width <= 900) {
              await expect(direct).toBeHidden();
              await expect(menu(page).getByRole('radiogroup',{name:'السمة'})).toBeVisible();
              await expect(menu(page).getByRole('link',{name:'تسجيل الدخول'})).toBeVisible();
            } else {
              await expect(direct.getByRole('radiogroup',{name:'السمة'})).toBeVisible();
              await expect(direct.getByRole('link',{name:'تسجيل الدخول'})).toBeVisible();
              await expect(menu(page).getByRole('radiogroup',{name:'السمة'})).toBeHidden();
              await expect(menu(page).getByRole('link',{name:'تسجيل الدخول'})).toBeHidden();
            }
            await menu(page).getByRole('link',{name:'الصفحة الرئيسية'}).focus();
            await expect(menu(page).getByRole('link',{name:'الصفحة الرئيسية'})).toBeFocused();
            await page.keyboard.press('Escape');
            await expect(burger(page)).toBeFocused();
            await expect(burger(page)).toHaveAttribute('aria-expanded','false');
          } else {
            await expect(burger(page)).toBeHidden();
            await expect(links.getByRole('link',{name:'القدرات'})).toBeVisible();
            await expect(direct.getByRole('radiogroup',{name:'السمة'})).toBeVisible();
          }
          await info.attach(`${path.slice(1)}-${width}-banner`,{body:await nav(page).ariaSnapshot(),contentType:'text/plain'});
        }
      }
    });
  });
}

test('asymmetric browser safe areas protect the frame and the last menu controls in RTL', async ({page,context,browserName}, info) => {
  test.skip(browserName !== 'chromium', 'Browser safe-area override is Chromium CDP');
  await page.emulateMedia({ reducedMotion:'reduce' });
  await page.setViewportSize({width:740,height:320});
  const client = await context.newCDPSession(page);
  await client.send('Emulation.setSafeAreaInsetsOverride',{insets:{top:28,left:42,right:54,bottom:31}});
  for (const path of ['/auth','/capabilities']) {
    await page.goto(path);
    await expect(mainHeading(page)).toBeVisible();
    const f = await frame(page);
    expect(f.header.x).toBe(0);
    expect(f.header.y).toBe(0);
    expect(f.brand.y).toBeGreaterThanOrEqual(28);
    expect(f.burger.x).toBeGreaterThanOrEqual(42);
    expect(f.brand.right).toBeLessThanOrEqual(740-54);
    await target(burger(page));
    await burger(page).press('Enter');
    await expect(menu(page)).toBeVisible();
    expect(await frame(page)).toEqual(f);
    const m = await rect(menu(page));
    expect(m.bottom).toBeLessThanOrEqual(320-31);
    const last = menu(page).getByRole('link',{name:'تسجيل الدخول'});
    await last.focus();
    await twoFrames(page);
    await expect(last).toBeFocused();
    await target(last);
    expect((await rect(last)).bottom).toBeLessThanOrEqual(m.bottom);
    expect((await rect(last)).x).toBeGreaterThanOrEqual(42);
    expect(await last.evaluate(el => {
      const r=el.getBoundingClientRect(); return el.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2));
    })).toBe(true);
    await page.screenshot({path:info.outputPath(`${path.slice(1)}-740-safe-area-open.png`),animations:'disabled'});
    await page.keyboard.press('Escape');
    await expect(burger(page)).toBeFocused();
  }
  await client.detach();
});

test('Register stays above the reading index and below higher-priority layers', async ({page,context,browserName}, info) => {
  test.skip(browserName !== 'chromium', 'Browser safe-area override is Chromium CDP');
  await page.emulateMedia({ reducedMotion:'reduce' });
  await page.setViewportSize({width:740,height:320});
  const client = await context.newCDPSession(page);
  await client.send('Emulation.setSafeAreaInsetsOverride',{insets:{top:28,left:42,right:54,bottom:31}});
  await page.goto('/capabilities');
  await expect(mainHeading(page)).toBeVisible();
  const chip = page.locator('.ula-spine-chip');
  await expect(chip).toBeVisible();
  const chipAx = await chip.ariaSnapshot();
  const chipBox = await rect(chip);
  const closedZ = await nav(page).evaluate(el => getComputedStyle(el).zIndex);
  expect(closedZ).toBe(await chip.evaluate(el => getComputedStyle(el).zIndex));
  await burger(page).press('Enter');
  const register = menu(page).getByRole('link',{name:'أنشئ حسابك'});
  await register.focus();
  await expect(register).toBeFocused();
  await twoFrames(page);
  const action = await rect(register);
  await expect(menu(page)).toHaveAttribute('data-state','open');
  const menuLayer = await nav(page).evaluate(el => getComputedStyle(el).getPropertyValue('--z-menu').trim());
  expect(Number(menuLayer)).toBeGreaterThan(Number(closedZ));
  await expect(nav(page)).toHaveCSS('z-index',menuLayer);
  const openZ = await nav(page).evaluate(el => Number(getComputedStyle(el).zIndex));
  // Verify the actual overlap precondition; target hit testing alone
  // cannot see this pointer-events:none reading indicator.
  expect(Math.min(action.right,chipBox.right)-Math.max(action.x,chipBox.x)).toBeGreaterThan(0);
  expect(Math.min(action.bottom,chipBox.bottom)-Math.max(action.y,chipBox.y)).toBeGreaterThan(0);
  expect(openZ).toBeGreaterThan(Number(closedZ));
  expect(await register.evaluate(e => e.matches(':focus-visible'))).toBe(true);
  await page.screenshot({path:info.outputPath('register-above-index.png'),animations:'disabled'});

  // No PublicShell route needs to invoke an app dialog to exercise this
  // layering contract. Mount a local fixture at the actual dialog rung.
  await page.evaluate(() => {
    const fixture = document.createElement('div');
    fixture.id = 'p10-fixture-priority-dialog';
    fixture.setAttribute('role','dialog');
    fixture.setAttribute('aria-label','Dialog layer test fixture');
    Object.assign(fixture.style,{position:'fixed',inset:'0',zIndex:'var(--z-dialog)',background:'var(--bg)'});
    document.body.append(fixture);
  });
  const dialog = page.getByRole('dialog',{name:'Dialog layer test fixture'});
  expect(await dialog.evaluate(el => Number(getComputedStyle(el).zIndex))).toBeGreaterThan(openZ);
  expect(await dialog.evaluate((el,{x,y}) => el.contains(document.elementFromPoint(x,y)),{x:action.x+action.w/2,y:action.y+action.h/2})).toBe(true);
  await dialog.evaluate(el => el.remove());
  await page.keyboard.press('Escape');
  await expect(burger(page)).toBeFocused();
  await expect(menu(page).getByRole('link')).toHaveCount(0);
  await expect(nav(page)).toHaveCSS('z-index',closedZ);
  expect(await rect(chip)).toEqual(chipBox);
  expect(await chip.ariaSnapshot()).toBe(chipAx);
  await page.screenshot({path:info.outputPath('closed-chip-restored.png'),animations:'disabled'});
  await burger(page).press('Enter');
  await register.focus();
  await register.click();
  await expect(page).toHaveURL(/\/auth\/register$/);
  await expect(mainHeading(page)).toBeVisible();
  await client.detach();
});

test('keyboard opens a destination and Back returns to the original public page; gated link resumes after sign-in', async ({page}) => {
  await page.setViewportSize({width:390,height:844});
  await page.goto('/capabilities');
  await expect(mainHeading(page)).toBeVisible();
  await burger(page).press('Enter');
  await menu(page).getByRole('link',{name:'المساعدة'}).press('Enter');
  await expect(page).toHaveURL(/\/help$/);
  await page.goBack();
  await expect(page).toHaveURL(/\/capabilities$/);
  await expect(burger(page)).toHaveAttribute('aria-expanded','false');
  await expect(menu(page).getByRole('link')).toHaveCount(0);
  await burger(page).press('Enter');
  await menu(page).getByRole('link',{name:'المسابقات'}).press('Enter');
  await expect(page).toHaveURL(/\/auth$/);
  await page.locator('#auth-email').fill(VALID_LOGIN.email);
  await page.locator('#auth-password').fill(VALID_LOGIN.password);
  await page.getByRole('button',{name:'تسجيل الدخول',exact:true}).click();
  await expect(page).toHaveURL(/\/competitions$/);
  await expect(page.getByRole('banner').getByRole('button',{name:'فتح القائمة'})).toBeVisible();
});
