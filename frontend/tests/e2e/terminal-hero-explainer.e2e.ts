import { test, expect } from './fixtures/e2e';

const chapters = ['البنية الأكاديمية', 'تشغيل المقرّر', 'الأدوار والصلاحيات'];

for (const viewport of [{ width: 320, height: 740 }, { width: 360, height: 800 }, { width: 1440, height: 900 }]) {
  test(`a guest can understand and revisit the three hero chapters at ${viewport.width}px`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.goto('/');
    const hero = page.locator('[data-terminal-hero]');
    await expect(hero).toHaveAttribute('data-terminal-hero-ready', '');
    const current = hero.locator('[data-terminal-hero-card]:has([data-active=true])');
    await expect(current.getByText('أُلارا، نظام تشغيل المؤسسة التعليمية', { exact: true })).toBeInViewport({ ratio: 1 });
    await expect(current.locator('[data-terminal-hero-detail]')).toContainText('الجداول والتدريس والتقييم والعمل الإداري');
    await expect(current.locator('[data-terminal-hero-detail]')).toContainText('للطالب والمدرّس وإدارة الجامعة');
    const rail = hero.locator('.tl-hero-runway');
    await expect(rail).toBeInViewport({ ratio: 1 });
    const readFill = () => rail.locator('span').evaluateAll(parts => parts.map(part => {
      const fill = getComputedStyle(part, '::after').transform;
      return new DOMMatrixReadOnly(fill).a;
    }));
    await expect.poll(readFill).toEqual([0, 0, 0]);
    const index = hero.getByRole('navigation', { name: 'فصول عرض أُلارا' });
    for (const title of chapters) {
      const control = index.getByRole('button', { name: title });
      await expect(control).toBeInViewport({ ratio: 1 });
      expect(await control.evaluate(el => el.getBoundingClientRect().height)).toBeGreaterThanOrEqual(44);
    }
    await expect(index.getByRole('button', { name: chapters[0] })).toHaveAttribute('aria-current', 'step');
    const seats = [
      { chapter: 1, fraction: .597, detail: 'سجلّه الأكاديمي', beat: 'التقييم والسجلّ' },
      { chapter: 2, fraction: .981, detail: 'ضمن صلاحياتها', beat: 'النتائج من الطالب إلى المؤسّسة' },
      { chapter: 0, fraction: .259, detail: 'قاعة تدريسه', beat: 'من الهيكل إلى قاعة الدرس' },
    ];
    for (const { chapter, fraction, detail, beat } of seats) {
      const button = index.getByRole('button', { name: chapters[chapter] });
      if (chapter === 1) await button.click();
      else {
        await button.focus();
        await button.press('Enter');
      }
      await expect(button).toBeFocused();
      await expect(button).toHaveAttribute('aria-current', 'step');
      await expect(current.locator('[data-terminal-hero-detail]')).toContainText(detail);
      await expect(current.locator('[data-terminal-hero-beat]')).toHaveText(beat);
      await expect(current.locator('[data-terminal-hero-beat]')).toBeInViewport({ ratio: 1 });
      await expect.poll(() => hero.evaluate(el => Number((el as HTMLElement).style.getPropertyValue('--terminal-progress')))).toBeCloseTo(fraction, 2);
      await expect.poll(async () => {
        const fill = await readFill();
        return fill.every((value, i) => Math.abs(value - Math.max(0, Math.min(1, fraction * 3 - i))) < .012);
      }).toBe(true);
    }
    await expect(index.locator('[aria-current=step]')).toHaveCount(1);
    const explore = hero.getByRole('link', { name: 'مرّر للاستكشاف' });
    await expect(explore).toBeInViewport({ ratio: 1 });
    await explore.focus();
    for (const label of [...chapters].reverse()) {
      await page.keyboard.press('Shift+Tab');
      await expect(index.getByRole('button', { name: label })).toBeFocused();
    }
    await expect(index.getByRole('button', { name: chapters[0] })).toHaveAttribute('aria-current', 'step');
    await explore.focus();
    await explore.press('Enter');
    await expect(page).toHaveURL(/#product$/);
  });
}

test('switching to reduced motion removes the scrub controls and keeps all three stories', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/');
  const hero = page.locator('[data-terminal-hero]');
  const index = hero.getByRole('navigation', { name: 'فصول عرض أُلارا' });
  await expect(index).toBeVisible();
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(index).toBeHidden();
  await expect(hero.locator('.tl-hero-stage')).toHaveCSS('position', 'relative');
  await expect(hero.locator('.tl-hero-still:visible')).toHaveCount(3);
  await expect(hero.locator('.tl-hero-runway')).toBeHidden();
  await expect(hero.locator('.tl-hero-flow:visible')).toHaveCount(3);
  await expect(hero.locator('.tl-hero-beat-label:visible')).toHaveCount(0);
  const description = hero.locator('#tl-hero-description li');
  await expect(description).toHaveText([/الكلّية فالقسم والبرنامج والمقرّر/, /الامتحانات والدرجات/, /مؤشّرات مجمّعة/]);
  await expect(hero.getByRole('link', { name: 'مرّر للاستكشاف' })).toHaveAttribute('href', '#product');
});
