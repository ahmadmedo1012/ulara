/**
 * r383 — حبة البحث في الشريط العلوي تحت تكبير النص.
 *
 * الآلية موسومة بصراحة: لا يوجد في Chromium «تكبير نص فقط»، فيحاكي
 * هذا الحزام Firefox «zoom text only» بمضاعفة درجات --fs-* الدلالية
 * عبر ورقة أنماط مُحقونة (النص يتضاعف والهندسة بالبكسل تبقى) — وهو
 * وكيل مخبري، وليس تكبير متصفح حقيقي. الاختبار يثبّت العقد لا
 * الآلية: منطقة الاختصار المحجوزة داخل الحقل لا تقلّ عن عرض حبة
 * ⌘K/Ctrl+K مهما كبر النص، والوضع العادي يبقى على حجزه الأصلي.
 */
import { test, expect } from './fixtures/e2e';

/* مضاعفة الدرجات الدلالية فقط — نفس وكيل التدقيق اليدوي. */
const DOUBLE_TEXT = `:root {
  --fs-body: clamp(32px, 2.3vw, 36px) !important;
  --fs-chrome: clamp(30px, 2vw, 34px) !important;
  --fs-sm: 26px !important;
  --fs-xs: 26px !important;
  --fs-xxs: 26px !important;
}`;

test.use({ e2eRole: 'STUDENT' });

test('حبة الاختصار لا تغطي نص الحقل عند مضاعفة النص', async ({ page }) => {
  await page.goto('/student/dashboard');
  const input = page.locator('.topbar-search.has-shortcut input');
  const chip = page.locator('.topbar-search-shortcut');
  await expect(input).toBeVisible();
  await expect(chip).toBeVisible();

  const measure = async () => {
    const reserve = await input.evaluate((el) => parseFloat(getComputedStyle(el).paddingInlineEnd));
    const chipWidth = await chip.evaluate((el) => el.getBoundingClientRect().width);
    return { reserve, chipWidth };
  };

  // الوضع العادي: الحجز الأصلي (سلم المسافات) يغطي الحبة — بلا تغيير.
  const normal = await measure();
  expect(normal.reserve).toBe(64);
  expect(normal.chipWidth).toBeLessThanOrEqual(normal.reserve);

  // وكيل النص 200%: الحجز ينمو مع النص ويظل يغطي الحبة (بسماحية 4px
  // لكسور القياس بين خط الحقل وخط الحبة).
  await page.addStyleTag({ content: DOUBLE_TEXT });
  await expect.poll(async () => (await measure()).reserve).toBeGreaterThan(64);
  await expect.poll(async () => {
    const { chipWidth, reserve } = await measure();
    return chipWidth - reserve;
  }).toBeLessThanOrEqual(4);
});
