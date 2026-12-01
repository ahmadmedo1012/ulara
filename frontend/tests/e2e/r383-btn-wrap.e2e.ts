/**
 * r383-btn-wrap.e2e.ts — حزام التفاف تسمية الزرّ على الهواتف (r383).
 *
 * r176f (E-06) أجاز التفاف التسمية العربية عند ≤420px لكنه ترك
 * block-size ثابتًا مع overflow:hidden — فانقصّ السطر الثاني من
 * التسمية الملتفّة («تعيين مسجل عام» على /owner/institutions @320:
 * clientHeight 42 مقابل scrollHeight 49). الترميم يجعل الزرّ
 * بمحتواه عند الالتفاف مع بقاء أرضيات السجلّ (40/44/48px).
 *
 * يقيس:
 *   1. الزرّ الملتفّ لا يقصّ محتواه (scrollHeight ≤ clientHeight+1)؛
 *   2. التسمية داخل صندوق الزرّ فعلًا (لا تجاوز بصري)؛
 *   3. زرّ السطر الواحد يحافظ على سجلّ 44px بلا تغيير (هوية البكسل).
 */
import { test, expect } from './fixtures/e2e';

test.use({ e2eRole: 'OWNER', viewport: { width: 320, height: 800 } });

test('الزرّ الملتفّ عند 320 لا يقصّ تسميته وزرّ السطر الواحد يبقى على سجلّه', async ({ page }) => {
  await page.goto('/owner/institutions');
  const wrapped = page.getByRole('button', { name: 'تعيين مسجل عام' }).first();
  await expect(wrapped).toBeVisible();

  const m = await page.evaluate(() => {
    const find = (t: string) =>
      Array.from(document.querySelectorAll('button.btn')).find((b) => (b.textContent || '').includes(t)) as HTMLElement;
    const wb = find('تعيين مسجل عام');
    const ob = find('تعليق'); // سطر واحد — حارس الهوية
    const label = wb.querySelector('span:not(.btn-motion-label-dup)') || wb;
    const lr = label.getBoundingClientRect();
    const br = wb.getBoundingClientRect();
    return {
      wrappedClip: wb.scrollHeight - wb.clientHeight,
      labelInside:
        lr.top >= br.top - 1 && lr.bottom <= br.bottom + 1,
      oneLineClip: ob.scrollHeight - ob.clientHeight,
      oneLineH: Math.round(ob.getBoundingClientRect().height),
    };
  });

  /* 1+2: لا قصّ والتسمية داخل الصندوق */
  expect(m.wrappedClip).toBeLessThanOrEqual(1);
  expect(m.labelInside).toBe(true);
  /* 3: زرّ السطر الواحد على أرضية 44px (sm داخل الجدول) بلا دلتا بكسل */
  expect(m.oneLineClip).toBeLessThanOrEqual(1);
  expect(m.oneLineH).toBe(44);
});
