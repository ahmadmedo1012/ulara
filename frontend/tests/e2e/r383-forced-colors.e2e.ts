/**
 * r383 — حدود عناصر التحكم في forced-colors (تباين ويندوز القسري).
 *
 * قبل r383 كانت كتل الأزرار غير المشمولة بـ .btn (أزرار الهبوط
 * w369-btn، وزر الدخول auth-submit، وأنظمة icon/pdf/vpc/cal/artlib)
 * تفقد كل حدّ مرئي في forced-colors فتتحوّل إلى نصّ عادي — الإصلاح
 * (components.css، كتلة A11Y ADAPTATIONS) يمنحها إطار ButtonText.
 *
 * هذا الحزام يثبّت ثلاثة أشياء بأنماط محسوبة (لا لقطات، فلا حساسية
 * للحركة): حدود ممثّلي الأنظمة في forced-colors، حلقة التركيز 3px،
 * وأنّ الوضع العادي لم يتغيّر (بلا إطار مُضاف على أزرار الهبوط).
 */
import { test, expect } from './fixtures/e2e';

test.describe('forced-colors: حدود الأزرار وحلقة التركيز', () => {
  test.use({ e2eRole: 'guest', forcedColors: 'active' });

  test('أزرار الهبوط الأساسية والشبحية تستعيد حدودها', async ({ page }) => {
    await page.goto('/');
    /* r402: `/` ships the world landing — the same two control systems the
       r383 fix targets, under the world button names. */
    const primary = page.locator('.w2-btn--primary').first();
    const ghost = page.locator('.w2-btn--quiet').first();
    await expect(primary).toBeVisible();
    await expect(ghost).toBeVisible();
    for (const el of [primary, ghost]) {
      const border = await el.evaluate((node) => {
        const cs = getComputedStyle(node);
        return { width: cs.borderTopWidth, style: cs.borderTopStyle };
      });
      expect(border).toEqual({ width: '1px', style: 'solid' });
    }
  });

  test('زر الدخول في /auth يستعيد حدوده', async ({ page }) => {
    await page.goto('/auth');
    const submit = page.locator('.auth-submit');
    await expect(submit).toBeVisible();
    const border = await submit.evaluate((node) => {
      const cs = getComputedStyle(node);
      return { width: cs.borderTopWidth, style: cs.borderTopStyle };
    });
    expect(border).toEqual({ width: '1px', style: 'solid' });
  });

  test('حلقة :focus-visible تقاس 3px مصمتة', async ({ page }) => {
    await page.goto('/');
    /* r420a11: wait for the landing's own CTA to be visible BEFORE
       tabbing — goto resolves at load, but under dev-server load the
       React tree (and its first tabbables) mounts later; blind Tabs
       fired into the boot plate/body read outline '' forever
       (measured locally: deterministic fail at 8 workers, pass in
       CI's 2-worker shard). The ring assertion below is unchanged:
       the first real :focus-visible stop must measure 3px solid. */
    await expect(page.locator('.w2-btn--primary').first()).toBeVisible();
    // Tab ينقل التركيز بأسلوب لوحة المفاتيح فيطابق :focus-visible؛ أيًّا
    // كان العنصر الذي يستقرّ عليه التركيز، قاعدة forced-colors العالمية
    // تفرض outline بسماكة 3px مصمتة.
    let ring = { width: '', style: '' };
    for (let i = 0; i < 6; i++) {
      await page.keyboard.press('Tab');
      ring = await page.evaluate(() => {
        const el = document.activeElement;
        if (!el || el === document.body) return { width: '', style: '' };
        const cs = getComputedStyle(el);
        return { width: cs.outlineWidth, style: cs.outlineStyle };
      });
      if (ring.style === 'solid') break;
    }
    expect(ring).toEqual({ width: '3px', style: 'solid' });
  });
});

test.describe('الوضع العادي: بلا إطار مُضاف على أزرار الهبوط', () => {
  test.use({ e2eRole: 'guest' });

  test('أزرار الهبوط تحتفظ بحدودها التصميمية الأصلية (صفر)', async ({ page }) => {
    await page.goto('/');
    const primary = page.locator('.w369-btn-primary').first();
    await expect(primary).toBeVisible();
    const width = await primary.evaluate((node) => getComputedStyle(node).borderTopWidth);
    expect(width).toBe('0px');
  });
});
