/**
 * r383-check-target.e2e.ts — أهداف النقر لمربّعات/أزرار الاختيار الأصلية (r383).
 *
 * WCAG 2.5.8: الشكل 13px يبقى كما هو — الهدف هو <label> الغلاف.
 * الغلاف أخذ أرضية 24px على المؤشر الدقيق و44px على المؤشر الخشن.
 * المقاعد: محرّر الأسئلة (.exa-choice-correct)، تفاصيل القالب
 * (.exa-check ضابطة — كانت ممتثلة أصلًا)، ملصق «تثبيت» في المجتمع
 * (.pin-check-label — الهدف هو الملصق المسمّي الوحيد، 5-C4).
 * يقيس الأرضيات على المقعدين ويؤكّد ثبات صندوق الشكل نفسه.
 */
import { test as pwTest, expect, type BrowserContext, type Page } from '@playwright/test';
import { installMockApi, seedSession } from './fixtures/mock-transport';
import { TEACHER_USER, ADMIN_USER, type FixtureUser } from './fixtures/api-fixtures';

async function boot(browser: any, user: FixtureUser, coarse: boolean) {
  const context: BrowserContext = await browser.newContext({
    baseURL: process.env.ULARA_E2E_BASE_URL ?? 'http://localhost:5173', locale: 'ar',
    viewport: coarse ? { width: 390, height: 844 } : { width: 1280, height: 900 },
    hasTouch: coarse, timezoneId: 'UTC',
  });
  await context.addInitScript(() => { try { sessionStorage.setItem('ulara-intro-skip', '1'); } catch {} });
  await seedSession(context, user, {});
  await installMockApi(context, { sessionUser: user });
  const page = await context.newPage();
  return { context, page };
}

/* Measure the SETTLED state (the sheet-spec lesson): wait for the
 * dialog's OWN entry animations to finish — never a fixed timeout,
 * never document-wide getAnimations (infinite pulses hang it). */
async function settleDialog(page: Page) {
  const dialog = page.getByRole('dialog').first();
  await dialog.evaluate(async (el) => {
    await Promise.all(
      el.getAnimations({ subtree: true }).map((a) => a.finished.catch(() => {})),
    );
  });
}

type SeatRow = { cls: string; h: number; glyph: number | null };

const SEAT_JS = `
(() => {
  const out = [];
  for (const el of Array.from(document.querySelectorAll(
    "label:has(> input:is([type='checkbox'],[type='radio'])), .pin-check-label"))) {
    const r = el.getBoundingClientRect();
    if (r.width === 0) continue;
    const input = el.querySelector("input:is([type='checkbox'],[type='radio'])");
    out.push({
      cls: (el.getAttribute('class') || '').split(' ')[0],
      h: Math.round(r.height),
      glyph: input ? Math.round(input.getBoundingClientRect().width) : null,
    });
  }
  return out;
})()`;

for (const coarse of [false, true]) {
  const floor = coarse ? 44 : 24;
  pwTest(`أهداف الاختيار >= ${floor}px (${coarse ? 'مؤشر خشن' : 'مؤشر دقيق'})`, async ({ browser }) => {
    /* مقعد 1: محرّر الأسئلة — أهداف «صحيحة» */
    const { context, page } = await boot(browser, TEACHER_USER, coarse);
    await page.goto('/teacher/exams', { waitUntil: 'domcontentloaded' });
    await page.waitForLoadState('networkidle').catch(() => {});
    await page.getByRole('tab', { name: 'بنك الأسئلة' }).click();
    await page.getByRole('button', { name: 'سؤال جديد' }).first().click();
    await page.locator('.exa-choice-correct').first().waitFor({ state: 'visible' });
    await settleDialog(page); /* settle the dialog entrance scale — rects are transform-affected */
    /* r420a11: poll for the seat rows instead of one instant read —
       under shard load the first evaluate can land while the dialog
       mounts (CI run 49069040300: rows.length===0 on the coarse
       attempt, retry passed 22s; locally green). The floor loop
       below is unchanged — only the mount wait is budgeted. */
    await expect.poll(async () => (await page.evaluate<SeatRow[]>(SEAT_JS)).length).toBeGreaterThan(0);
    let rows: SeatRow[] = await page.evaluate<SeatRow[]>(SEAT_JS);
    for (const r of rows) expect(r.h, `${r.cls} target height`).toBeGreaterThanOrEqual(floor);
    const glyphAuthor = rows.find((r) => r.glyph != null)?.glyph;

    /* مقعد 2: تفاصيل القالب — .exa-check الضابطة */
    await page.goto('/teacher/exams/tpl_e2e_quiz4', { waitUntil: 'domcontentloaded' });
    await page.waitForLoadState('networkidle').catch(() => {});
    /* r420a11: same mount poll as seat 1 — networkidle can settle on
       the skeleton before the template detail rows mount. */
    await expect.poll(async () => (await page.evaluate<SeatRow[]>(SEAT_JS)).length).toBeGreaterThan(0);
    rows = await page.evaluate(SEAT_JS);
    for (const r of rows) expect(r.h, `${r.cls} target height`).toBeGreaterThanOrEqual(floor);
    await context.close();

    /* مقعد 3: ملصق «تثبيت» في مجتمع الإدارة */
    const c2 = await boot(browser, ADMIN_USER, coarse);
    await c2.page.goto('/admin/community', { waitUntil: 'domcontentloaded' });
    await c2.page.waitForLoadState('networkidle').catch(() => {});
    await c2.page.getByRole('button', { name: 'إعلان جديد' }).first().click();
    const pin = c2.page.locator('.pin-check-label');
    await pin.first().waitFor({ state: 'visible' });
    await settleDialog(c2.page); /* settle the composer entrance scale */
    const pinH = (await pin.first().boundingBox())!.height;
    expect(pinH, 'pin-check-label target height').toBeGreaterThanOrEqual(floor);
    await c2.context.close();

    /* ثبات الشكل: صندوق الـ13px لا يتغيّر بين المقعدين */
    expect(glyphAuthor).toBe(13);
  });
}
