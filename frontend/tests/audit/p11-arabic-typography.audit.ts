/**
 * Manual P11 browser audit. Run with tsx against a loopback-only frontend
 * server. Optionally pass ULARA_E2E_EXECUTABLE (Chromium) or WPE_EXEC
 * (a locally installed Playwright-compatible Linux WPE launcher).
 */
import { expect } from '@playwright/test';
import { chromium, webkit } from 'playwright';
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { FIXED_NOW_ISO, QUALITY_ALERTS, ROLE_USERS } from '../e2e/fixtures/api-fixtures';
import { installMockApi, ok, seedSession } from '../e2e/fixtures/mock-transport';

const base = new URL(process.env.ULARA_E2E_BASE_URL ?? 'http://127.0.0.1:5381');
if (base.protocol !== 'http:' || base.hostname !== '127.0.0.1') {
  throw new Error('The P11 audit uses local mock data only. Use an HTTP 127.0.0.1 frontend.');
}
const out = resolve(process.env.P11_AUDIT_OUT ?? '/tmp/ulara-p11-typography-audit');
mkdirSync(out, { recursive: true });
const isWpe = Boolean(process.env.WPE_EXEC);
const browser = await (isWpe ? webkit : chromium).launch({
  executablePath: process.env.WPE_EXEC ?? process.env.ULARA_E2E_EXECUTABLE,
});
const qualityPath = '/quality/dashboard';
const teacherPath = '/teacher/grades';
const rows: unknown[] = [];
const alertOnly = process.env.P11_ALERT_ONLY === '1';
const baselineTitle = process.env.P11_ALERT_BEFORE === '1';
if (baselineTitle && !alertOnly) throw new Error('P11_ALERT_BEFORE requires P11_ALERT_ONLY=1');

async function open(role: 'QUALITY' | 'TEACHER', width: number, colorScheme: 'dark' | 'light', forcedColors: 'active' | 'none') {
  const context = await browser.newContext({
    baseURL: base.origin,
    viewport: { width, height: 850 },
    colorScheme,
    forcedColors,
    locale: 'ar',
    reducedMotion: width === 390 ? 'no-preference' : 'reduce',
    timezoneId: 'UTC',
    serviceWorkers: 'block',
  });
  const user = ROLE_USERS[role];
  await context.route(u => u.origin !== base.origin && /^https?:$/.test(u.protocol), route => route.abort('blockedbyclient'));
  await seedSession(context, user, { theme: colorScheme });
  await context.addInitScript(() => sessionStorage.setItem('ulara-intro-skip', '1'));
  await installMockApi(context, { sessionUser: user });
  const page = await context.newPage();
  await page.clock.setFixedTime(FIXED_NOW_ISO);
  return { context, page };
}

try {
  for (const [width, theme] of [[320, 'light'], [320, 'dark'], [390, 'light'], [390, 'dark'], [1280, 'light'], [1280, 'dark']] as const) {
    const id = `alert-title-${width}-${theme}`;
    const { context, page } = await open('QUALITY', width, theme, 'none');
    try {
      await page.goto(qualityPath);
      const apiTitle = QUALITY_ALERTS.alerts[1].title;
      const title = page.locator('.alert-title').filter({ hasText: apiTitle });
      await expect(title).toBeVisible({ timeout: 15000 });
      await page.evaluate(() => document.fonts.ready);
      const info = await title.evaluate(el => {
        const token = 'CS-310';
        const wrapper = el.querySelector('bdi');
        const node = wrapper?.firstChild ?? el.firstChild!;
        const s = node.textContent!.indexOf(token);
        const rects = [...token].map((_, i) => {
          const range = document.createRange();
          range.setStart(node, s + i);
          range.setEnd(node, s + i + 1);
          const r = range.getBoundingClientRect();
          return { x: r.x, y: r.y, w: r.width };
        });
        return { wording: el.textContent, tokenRows: new Set(rects.map(r => Math.round(r.y))).size,
          ltr: rects.every((r, i) => i === 0 || r.x >= rects[i - 1].x),
          parentDirection: getComputedStyle(el).direction,
          tokenDirection: wrapper ? getComputedStyle(wrapper).direction : null,
          pageWidth: document.documentElement.scrollWidth,
        };
      });
      expect(info.wording).toBe(apiTitle);
      expect(info.parentDirection).toBe('rtl');
      expect(info.pageWidth).toBeLessThanOrEqual(width);
      if (!baselineTitle) {
        expect(info.tokenDirection).toBe('ltr');
        expect(info.tokenRows).toBe(1);
        expect(info.ltr).toBe(true);
      }
      await title.scrollIntoViewIfNeeded();
      await page.screenshot({ path: resolve(out, `${id}.png`), animations: 'disabled' });
      await title.locator('..').screenshot({ path: resolve(out, `${id}-detail.png`), animations: 'disabled' });
      rows.push({ id, ...info });
    } finally { await context.close(); }
  }
  if (!baselineTitle) {
    const { context, page } = await open('QUALITY', 320, 'dark', 'none');
    try {
      const fixture = { ...QUALITY_ALERTS, alerts: QUALITY_ALERTS.alerts.map((a, i) => i !== 1 ? a : {
        ...a, title: 'بيانات (EE-201)، ثم MAT-240: لا تغيّر build-15 أو XX-54321 أو A-CS-12. القيمة 68٪',
      }) };
      await context.route('**/api/v1/quality/alerts', route => route.fulfill({ json: ok(fixture) }));
      await page.goto(qualityPath);
      const title = page.locator('.alert-title').filter({ hasText: 'EE-201' });
      await expect(title).toHaveText(fixture.alerts[1].title);
      await expect(title.locator('bdi')).toHaveText(['EE-201', 'MAT-240']);
      rows.push({ id: 'alert-mixed-token-boundaries', textUnchanged: true, isolated: await title.locator('bdi').allTextContents() });
    } finally { await context.close(); }
  }
  if (!alertOnly) for (const [width, theme] of [[320, 'light'], [390, 'dark'], [1280, 'dark']] as const) {
    const id = `quality-${width}-${theme}`;
    const { context, page } = await open('QUALITY', width, theme, 'none');
    try {
      let fail = true;
      await context.route('**/api/v1/quality/overview', route => fail ? route.fulfill({
        status: 503,
        json: { success: false, error: { code: 'UNAVAILABLE', message: 'تعذّر تحميل البيانات. حاول مرة أخرى بعد التحقّق من الاتصال.' } },
      }) : route.fallback());
      await page.goto(qualityPath);
      const mainHeading = page.getByRole('heading', { level: 1, name: 'لوحة الجودة', exact: true });
      const error = page.locator('.state-error[role="alert"]');
      const title = error.getByRole('heading');
      const retry = error.getByRole('button', { name: 'إعادة المحاولة', exact: true });
      await expect(title).toBeVisible({ timeout: 15000 });
      const leading = (element: Element) => {
        const style = getComputedStyle(element);
        return Number.parseFloat(style.lineHeight) / Number.parseFloat(style.fontSize);
      };
      expect(await mainHeading.evaluate(leading)).toBeGreaterThanOrEqual(1.349);
      expect(await title.evaluate(leading)).toBeGreaterThanOrEqual(1.449);
      await expect(error.locator('.state-desc')).toHaveCSS('font-size', '16px');
      await retry.focus();
      await expect(retry).toBeFocused();
      const target = (el: HTMLElement) => {
        const s = getComputedStyle(el);
        return { outline: s.outlineStyle, h: el.getBoundingClientRect().height, layoutH: el.offsetHeight, focused: el.matches(':focus-visible'), transform: s.transform, parentTransform: getComputedStyle(el.parentElement!).transform };
      };
      const initial = await retry.evaluate(target);
      await retry.evaluate(async el => {
        const animations = [...el.getAnimations(), ...(el.parentElement?.getAnimations() ?? [])];
        await Promise.allSettled(animations.map(animation => animation.finished));
      });
      const focus = await retry.evaluate(target);
      expect(focus.layoutH).toBeGreaterThanOrEqual(44);
      expect(focus.h).toBeGreaterThanOrEqual(44);
      expect(focus.focused).toBe(true);
      expect(focus.outline).not.toBe('none');
      const contrast = await error.evaluate(el => {
        const ctx = document.createElement('canvas').getContext('2d')!;
        const helpers = {
          luminance(value: string) {
            ctx.clearRect(0, 0, 1, 1);
            ctx.fillStyle = value;
            ctx.fillRect(0, 0, 1, 1);
            const [r, g, b, a] = ctx.getImageData(0, 0, 1, 1).data;
            if (a !== 255) throw new Error('Expected an opaque text or surface token');
            const [rd, gd, bd] = [r, g, b].map(channel => {
              const x = channel / 255;
              return x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4;
            });
            return 0.2126 * rd + 0.7152 * gd + 0.0722 * bd;
          },
          ratio(css: string, surface: number) {
            const text = this.luminance(getComputedStyle(el.querySelector(css)!).color);
            return Number(((Math.max(surface, text) + 0.05) / (Math.min(surface, text) + 0.05)).toFixed(2));
          },
        };
        const surface = helpers.luminance(getComputedStyle(el).backgroundColor);
        return { title: helpers.ratio('.state-title', surface), copy: helpers.ratio('.state-desc', surface) };
      });
      expect(contrast.title).toBeGreaterThanOrEqual(4.5);
      expect(contrast.copy).toBeGreaterThanOrEqual(4.5);
      await page.screenshot({ path: resolve(out, `${id}-retry.png`) });
      fail = false;
      await page.keyboard.press('Enter');
      await expect(error).toHaveCount(0, { timeout: 15000 });
      await expect(page.getByRole('heading', { name: 'تنبيهات الجودة', exact: true })).toBeVisible();
      const doc = await page.evaluate(() => ({ rect: document.documentElement.scrollWidth, view: innerWidth, dir: document.documentElement.dir }));
      expect(doc.rect).toBeLessThanOrEqual(doc.view);
      expect(doc.dir).toBe('rtl');
      rows.push({ id, initial, focus, contrast, doc });
    } finally { await context.close(); }
  }
  if (!alertOnly) for (const [width, theme, forced] of [[320, 'light', 'none'], [390, 'dark', 'none'], [390, 'light', 'active'], [1280, 'dark', 'none']] as const) {
    if (isWpe && forced === 'active') continue;
    const id = `select-${width}-${theme}-${forced}`;
    const { context, page } = await open('TEACHER', width, theme, forced);
    try {
      await page.goto(teacherPath);
      const select = page.getByRole('combobox', { name: 'المقرّر', exact: true }).first();
      await expect(select).toHaveValue('offr_e2e_algorithms', { timeout: 15000 });
      const info = await select.evaluate(el => ({
        appearance: getComputedStyle(el).appearance,
        direction: getComputedStyle(el).direction,
        height: el.getBoundingClientRect().height,
        padBlock: getComputedStyle(el).paddingBlockStart,
        padInline: getComputedStyle(el).paddingInlineStart,
        currentText: (el as HTMLSelectElement).selectedOptions[0]?.textContent,
        forcedColors: matchMedia('(forced-colors: active)').matches,
      }));
      expect(info.appearance).toBe('auto');
      expect(info.direction).toBe('rtl');
      expect(info.height).toBeGreaterThanOrEqual(44);
      expect(info.padBlock).toBe('4px');
      expect(info.padInline).toBe(width <= 360 ? '4px' : '8px');
      expect(info.currentText).toContain('CS-201');
      expect(info.forcedColors).toBe(forced === 'active');
      await select.focus();
      await expect(select).toBeFocused();
      const focus = await select.evaluate(el => ({ outline: getComputedStyle(el).outlineStyle, visible: el.matches(':focus-visible') }));
      expect(focus.visible).toBe(true);
      expect(focus.outline).not.toBe('none');
      await page.screenshot({ path: resolve(out, `${id}-focus.png`) });
      // Native popovers are not painted in every automation backend. Verify the
      // actual value/change path across engines; keyboard selection also in Chromium.
      if (isWpe) { await select.selectOption('offr_e2e_databases'); }
      else { await page.keyboard.press('End'); }
      await expect(select).toHaveValue('offr_e2e_databases');
      await expect(page.getByRole('heading', { name: /قواعد البيانات.*CS-310/ }).first()).toBeVisible();
      rows.push({ id, ...info, focus, selected: await select.inputValue(), input: isWpe ? 'selectOption' : 'trusted End' });
    } finally { await context.close(); }
  }
  writeFileSync(resolve(out, 'results.json'), JSON.stringify({ engine: isWpe ? 'Linux WPE' : 'Chromium', browser: browser.version(), rows }, null, 2));
  console.log(`${rows.length} P11 typography and control seats passed.`);
} finally { await browser.close(); }
