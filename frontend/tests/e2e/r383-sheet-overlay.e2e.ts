/**
 * r383-sheet-overlay.e2e.ts — ترميم قواعد Sheet البنيوية (r383).
 *
 * الحزمة كانت قد فقدت كلّ قواعدها البنيوية (بقيت التعليقات والإطارات
 * الحركية يتيمة): فظهر «الشيت» محتوًى ساكنًا في مجرى الصفحة بلا حاجب
 * ولا ارتساء ولا ارتفاع ظلّ — على /student/library كان زرّ «تصفية»
 * يُلحق عناصر التصفية أسفل الطية. هذا الحزام يقيس العقد المرمَّم:
 *   1. الحاجب fixed يغطّي نافذة العرض واللوح مرتسٍ بأسفلها داخلها؛
 *   2. الصفحة لا تنمو (لا شريط تمرّد أفقي ولا امتداد للمستند)؛
 *   3. التركيز يدخل الحوار ويعود إلى الزناد بعد Esc؛
 *   4. جسد الشيت يلتفّ حول النصّ الطويل غير المنقسم (overflow-wrap).
 */
import { test, expect } from './fixtures/e2e';

test.use({ e2eRole: 'STUDENT', viewport: { width: 390, height: 844 } });

test.describe('r383 — الشيت السفلي على /student/library', () => {
  test('يرتسي بأسفل النافذة فوق حاجب fixed ولا تنمو الصفحة', async ({ page }) => {
    await page.goto('/student/library');
    const trigger = page.getByRole('button', { name: /^تصفية/ }).first();
    await expect(trigger).toBeVisible();
    const docHBefore = await page.evaluate(() => document.documentElement.scrollHeight);

    await trigger.click();
    const dialog = page.getByRole('dialog', { name: 'تصفية الكتب' });
    await expect(dialog).toBeVisible();
    /* r383 integration fix (flaky under a fast harness): measure the
       SETTLED dock — wait for the overlay+panel entry animations
       (ulara-fade / ulara-sheet-slide-bottom) to finish. Scoped to the
       two elements' OWN animations: document-wide getAnimations()
       includes infinite pulses (notif-bell) whose .finished never
       resolves. The contract (docked, within viewport, page not grown)
       is unchanged — only the measurement timing. */
    await page.evaluate(() => {
      const overlay = document.querySelector('.sheet-overlay');
      const panel = document.querySelector('.sheet-panel');
      const anims = [...(overlay?.getAnimations({ subtree: false }) ?? []), ...(panel?.getAnimations({ subtree: false }) ?? [])];
      return Promise.all(anims.map((a) => a.finished.catch(() => undefined))).then(() => undefined);
    });

    const m = await page.evaluate(() => {
      const overlay = document.querySelector('.sheet-overlay')!;
      const panel = document.querySelector('[role="dialog"]')!;
      const ocs = getComputedStyle(overlay);
      const or = overlay.getBoundingClientRect();
      const pr = panel.getBoundingClientRect();
      return {
        overlayPosition: ocs.position,
        overlayCoversViewport:
          or.top <= 0 && or.left <= 0 &&
          or.bottom >= window.innerHeight && or.right >= window.innerWidth,
        panelWithinViewport:
          pr.top >= 0 && pr.bottom <= window.innerHeight + 1 &&
          pr.left >= -1 && pr.right <= window.innerWidth + 1,
        panelDockedBottom: Math.abs(pr.bottom - window.innerHeight) <= 2,
        scrimVisible: ocs.backgroundColor !== 'rgba(0, 0, 0, 0)' && ocs.backgroundColor !== 'transparent',
        docH: document.documentElement.scrollHeight,
        docScrollW: document.documentElement.scrollWidth,
        vw: window.innerWidth,
      };
    });
    expect(m.overlayPosition).toBe('fixed');
    expect(m.overlayCoversViewport).toBe(true);
    expect(m.scrimVisible).toBe(true);
    expect(m.panelWithinViewport).toBe(true);
    expect(m.panelDockedBottom).toBe(true);
    expect(m.docH).toBeLessThanOrEqual(docHBefore + 1);
    expect(m.docScrollW).toBeLessThanOrEqual(m.vw + 1);

    /* الجسد يلتفّ حول السلاسل الطويلة بدل قصّها (مسبار r383 الطويل). */
    const wrap = await page.evaluate(() => {
      const body = document.querySelector('.sheet-body');
      return body ? getComputedStyle(body).overflowWrap : 'missing';
    });
    expect(['break-word', 'anywhere']).toContain(wrap);

    /* التركيز داخل الحوار، وEsc يُغلق ويعيد التركيز إلى الزناد. */
    const focusInside = await page.evaluate(() => {
      const d = document.querySelector('[role="dialog"]');
      return d?.contains(document.activeElement) ?? false;
    });
    expect(focusInside).toBe(true);
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog', { name: 'تصفية الكتب' })).toHaveCount(0);
    await expect(trigger).toBeFocused();
  });
});
