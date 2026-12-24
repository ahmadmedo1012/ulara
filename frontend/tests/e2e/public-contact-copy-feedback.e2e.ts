import type { Page } from '@playwright/test';
import { expect, test } from './fixtures/e2e';

declare global {
  interface Window {
    __contactClipboard?: { writes: string[]; pending: { resolve: () => void; reject: () => void }[] };
  }
}

async function installClipboard(page: Page, defer = false) {
  await page.addInitScript(hold => {
    const clipboard: NonNullable<Window['__contactClipboard']> = { writes: [], pending: [] };
    window.__contactClipboard = clipboard;
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: {
      writeText: (text: string) => {
        clipboard.writes.push(text);
        if (!hold) return Promise.resolve();
        return new Promise<void>((resolve, reject) => clipboard.pending.push({ resolve, reject: () => reject(new Error('Clipboard unavailable')) }));
      },
    } });
  }, defer);
}

const copied = 'نُسخ ملخص الطلب. لم تُرسل بياناتك.';
const copyFailure = 'تعذّر النسخ. يمكنك تحديد النص ونسخه يدويًا.';

test.use({ reducedMotion: 'reduce' });
test.beforeEach(async ({ context, baseURL }) => {
  const origin = new URL(baseURL!).origin;
  await context.route('**/*', route => new URL(route.request().url()).origin === origin ? route.fallback() : route.abort());
});

for (const width of [390, 1440]) {
  test(`copied feedback follows the current draft at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 });
    await installClipboard(page);
    await page.goto('/#contact');
    const contact = page.locator('#contact');
    const name = contact.getByRole('textbox', { name: 'الاسم الكامل' });
    const copy = contact.getByRole('button', { name: 'انسخ التفاصيل' });
    const status = contact.locator('[role="status"]');
    await name.fill('Sample One');
    await copy.click();
    await expect(status).toHaveText(copied);
    await expect.poll(() => page.evaluate(() => window.__contactClipboard?.writes)).toEqual(['الاسم: Sample One']);

    await name.fill('Sample Two');
    await expect.soft(status, 'typing invalidates feedback for the old clipboard content').toHaveText('', { timeout: 800 });
    await copy.click();
    await expect(status).toHaveText(copied);
    await contact.getByRole('button', { name: 'جلسة تعريف بالمنصّة' }).click();
    await expect(contact.getByRole('combobox', { name: 'كيف نساعدك؟' })).toHaveValue('جلسة تعريف');
    await expect.soft(status, 'a topic chip is an edit even though it sits outside the form').toHaveText('', { timeout: 800 });
    await expect.poll(() => page.evaluate(() => window.__contactClipboard?.writes)).toEqual(['الاسم: Sample One', 'الاسم: Sample Two']);

    await copy.click();
    await expect(status).toHaveText(copied);
    await expect.poll(() => page.evaluate(() => window.__contactClipboard?.writes.at(-1))).toBe('الاسم: Sample Two\nكيف نساعدك؟: جلسة تعريف');
  });
}

test('a superseded copy cannot announce old success or failure', async ({ page }) => {
  await installClipboard(page, true);
  await page.goto('/#contact');
  const contact = page.locator('#contact');
  const notes = contact.getByRole('textbox', { name: /ملاحظات/ });
  const copy = contact.getByRole('button', { name: 'انسخ التفاصيل' });
  const status = contact.locator('[role="status"]');
  const settle = (index: number, outcome: 'resolve' | 'reject') => page.evaluate(async ({ index, outcome }) => {
    window.__contactClipboard!.pending[index]![outcome]();
    await new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
  }, { index, outcome });
  await notes.fill('Old notes');
  await copy.click();
  await expect.poll(() => page.evaluate(() => window.__contactClipboard?.writes)).toEqual(['ملاحظات: Old notes']);
  await notes.fill('Current notes');
  await settle(0, 'resolve');
  await expect.soft(status, 'a copy resolving after that draft changed is silent').toHaveText('', { timeout: 800 });

  await copy.click();
  await copy.click();
  await expect.poll(() => page.evaluate(() => window.__contactClipboard?.writes)).toEqual(['ملاحظات: Old notes', 'ملاحظات: Current notes', 'ملاحظات: Current notes']);
  await settle(2, 'resolve');
  await expect(status).toHaveText(copied);
  await settle(1, 'reject');
  await expect.soft(status, 'an older request cannot replace the latest success').toHaveText(copied, { timeout: 800 });

  await copy.click();
  await settle(3, 'reject');
  await expect(status).toHaveText(copyFailure);
});
