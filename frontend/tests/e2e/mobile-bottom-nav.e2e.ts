import { expect, test, type E2eRole } from './fixtures/e2e';
import { MY_EXAMS } from "./fixtures/api-fixtures";
import { installStatefulApi, statefulOk } from "./fixtures/mock-transport";

// The retired dock exposed these four shortcuts per role. Record them
// explicitly so route-map drift cannot make the replacement test vacuous.
const FORMER_SHORTCUTS: Record<Exclude<E2eRole, 'guest'>, readonly string[]> = {
  STUDENT: ['/student/dashboard', '/student/courses', '/student/ai', '/student/alerts'],
  TEACHER: ['/teacher/dashboard', '/teacher/schedule', '/teacher/students', '/teacher/intelligence'],
  ADMIN: ['/admin/dashboard', '/admin/faculties', '/admin/students', '/admin/teachers'],
  QUALITY: ['/quality/dashboard', '/quality/courses', '/quality/curriculum', '/quality/engagement'],
  OWNER: ['/owner/dashboard', '/owner/users', '/owner/realtime', '/owner/notifications'],
};

for (const [role, paths] of Object.entries(FORMER_SHORTCUTS)) {
  test.describe(`${role} phone navigation without a bottom dock`, () => {
    test.use({ e2eRole: role as Exclude<E2eRole, 'guest'>, viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' });

    test('all former shortcuts work from the phone drawer launcher', async ({ page }) => {
      await page.goto(paths[0]!);
      const header = page.getByRole('banner');
      const trigger = header.getByRole('button', { name: 'فتح القائمة', exact: true });
      const drawer = page.locator('#app-primary-navigation');
      const drawerAX = page.getByRole('navigation', { name: 'القائمة الرئيسية', exact: true });
      const close = drawer.getByRole('button', { name: 'إغلاق القائمة', exact: true });
      const backToDrawer = header.locator('.topbar-mobile-toggle');
      await expect(trigger).toHaveAttribute("aria-controls", "app-primary-navigation");
      await expect(trigger).not.toHaveAttribute("aria-haspopup");
      await expect(header.getByRole('button', { name: 'البحث والأوامر' })).toBeVisible();
      await expect(header.getByRole('button', { name: /ملف المستخدم/ })).toBeVisible();
      await expect(header.locator('.topbar-notif')).toBeVisible();
      await expect(header.locator('.topbar-notif-badge')).toHaveText('2');
      await expect(header.locator('.topbar-notif')).toHaveAccessibleName(/2/);
      await expect(page.locator('.bottom-nav')).toHaveCount(0);
      await expect(page.getByRole('navigation', { name: 'التنقّل السريع' })).toHaveCount(0);
      await expect(drawer).toHaveJSProperty('inert', true);
      await expect(drawerAX).toHaveCount(0);

      for (const path of paths) {
        await test.step(path, async () => {
          await trigger.press('Enter');
          await expect(close).toBeFocused();
          await expect(drawerAX).toHaveCount(1);
          // The visible group label is the accessible name; the title carries
          // the expand verb. Use the class/expanded state to reach each group.
          const groups = drawer.locator('.nav-group-toggle[aria-expanded="false"]');
          const count = await groups.count();
          for (let i = 0; i < count; i++) await groups.first().press('Enter');
          const routeLink = drawer.locator(`a[href="${path}"]`);
          await expect(routeLink).toBeVisible();
          expect(await routeLink.ariaSnapshot()).toContain('link');
          await routeLink.press('Enter');
          await expect(page).toHaveURL(new RegExp(`${path}$`));
          await expect(backToDrawer).toHaveAttribute('aria-expanded', 'false');
          await expect(drawer).toHaveJSProperty('inert', true);
          await expect(drawerAX).toHaveCount(0);
        });
      }

      await trigger.press('Enter');
      await expect(close).toBeFocused();
      await page.keyboard.press('Shift+Tab');
      await expect(drawer.getByRole('button', { name: 'إعادة عرض الجولة' })).toBeFocused();
      await page.keyboard.press('Tab');
      await expect(close).toBeFocused();
      await page.keyboard.press('Escape');
      await expect(trigger).toBeFocused();
      await expect(drawer).toHaveJSProperty('inert', true);
      await expect(drawerAX).toHaveCount(0);
    });
  });
}

test.describe('phone content uses the band recovered from the former dock', () => {
  test.use({ e2eRole: 'STUDENT', reducedMotion: 'reduce' });

  for (const viewport of [{ width: 320, height: 740 }, { width: 740, height: 320 }]) {
    test(`${viewport.width}×${viewport.height}`, async ({ page }) => {
      await page.setViewportSize(viewport);
      await page.goto('/student/courses');
      await expect(page.locator('h1.pf-page-title')).toHaveText('مقرّراتي الدراسية');
      const chrome = page.getByRole('banner');
      await expect(chrome.getByRole('button', { name: 'فتح القائمة' })).toBeVisible();
      await expect(page.locator('.bottom-nav')).toHaveCount(0);
      const area = await page.locator('.content').evaluate(el => ({
        bottom: el.getBoundingClientRect().bottom,
        height: window.innerHeight,
        reserve: parseFloat(getComputedStyle(el).marginBlockEnd),
        pageWidth: document.documentElement.scrollWidth,
        viewportWidth: innerWidth,
      }));
      expect(area.reserve).toBe(0);
      expect(area.bottom).toBeGreaterThanOrEqual(area.height - 1);
      expect(area.pageWidth).toBeLessThanOrEqual(area.viewportWidth + 1);
    });
  }
});

test.describe('short mobile task controls without a dock', () => {
  test.use({ e2eRole: 'STUDENT', reducedMotion: 'reduce', viewport: { width: 740, height: 320 } });

  test('AI composer is reachable with the text field focused and sends from the visible button', async ({ page }) => {
    const sent: string[] = [];
    await installStatefulApi(page, [{
      method: 'POST', pattern: '**/api/v1/ai/chat*',
      fulfill: async ({ route }) => {
        sent.push((route.request().postDataJSON() as { message: string }).message);
        await statefulOk(route, { reply: 'إجابة الاختبار', conversationId: 'short-ai', messageId: 'short-ai-1' });
      },
    }]);
    await page.goto('/student/ai');
    const field = page.getByRole('textbox', { name: 'اكتب سؤالك للمساعد' });
    await field.fill('ما خطة المراجعة؟');
    await expect(field).toBeFocused();
    // A short layout viewport while input is focused, not a physical keyboard claim.
    await page.setViewportSize({ width: 740, height: 244 });
    const send = page.getByRole('button', { name: 'إرسال', exact: true });
    await send.scrollIntoViewIfNeeded();
    await expect(send).toBeInViewport({ ratio: 1 });
    const box = (await send.boundingBox())!;
    expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(44);
    await send.click();
    await expect.poll(() => sent[0]).toBe('ما خطة المراجعة؟');
    await expect(page.locator('.bottom-nav')).toHaveCount(0);
    await expect(page.locator('html')).not.toHaveClass(/has-keyboard-open/);
  });

  test('exam answer and fixed submit both work when the viewport is short', async ({ page }) => {
    const templateId = MY_EXAMS[0]!.id;
    const attemptId = 'mobile-short-paper';
    const answers: string[] = [];
    let submissions = 0;
    await installStatefulApi(page, [
      { method: 'POST', pattern: `**/api/v1/exams/templates/${templateId}/start`, fulfill: async ({ route }) => {
        await statefulOk(route, {
          attemptId, title: 'اختبار الشاشة القصيرة', durationMin: 15,
          expiresAt: '2099-01-01T00:00:00.000Z',
          questions: [{ id: 'q-short', type: 'SHORT', prompt: 'اكتب مثالاً قصيراً', choices: null, points: 5 }],
        });
      } },
      { method: 'POST', pattern: `**/api/v1/exams/attempts/${attemptId}/answer`, fulfill: async ({ route }) => {
        answers.push((route.request().postDataJSON() as { answerText: string }).answerText);
        await statefulOk(route, { ok: true });
      } },
      { method: 'POST', pattern: `**/api/v1/exams/attempts/${attemptId}/submit`, fulfill: async ({ route }) => {
        submissions++;
        await statefulOk(route, { score: 5, maxScore: 5, status: 'SUBMITTED', needsManual: 1, passed: null });
      } },
    ]);
    await page.goto(`/student/online-exams/${templateId}`);
    await page.getByRole('button', { name: 'بدء الاختبار' }).click();
    const paper = page.locator('.r321x-taker .pf-page');
    const bar = page.locator('.oex-submit-bar');
    for (const width of [390, 920, 921, 1440]) {
      await page.setViewportSize({ width, height: 844 });
      await expect(paper).toHaveCSS('padding-block-end', width <= 920 ? '118px' : '96px');
      if (width <= 920) await expect(bar).toHaveCSS('position', 'fixed');
      else await expect(bar).not.toHaveCSS('position', 'fixed');
    }
    await page.setViewportSize({ width: 740, height: 320 });
    const field = page.getByPlaceholder('اكتب إجابتك هنا…');
    await field.fill('إجابة قصيرة');
    await expect(field).toBeFocused();
    await page.setViewportSize({ width: 740, height: 244 });
    await page.locator('.content').evaluate(el => { el.scrollTop = el.scrollHeight; });
    const submit = page.getByRole('button', { name: 'تسليم الاختبار', exact: true });
    await expect(bar).toHaveCSS('position', 'fixed');
    await expect(bar).toHaveCSS('inset-block-end', '0px');
    await expect(page.locator('.r321x-taker .pf-page')).toHaveCSS('padding-block-end', '118px');
    await expect(submit).toBeInViewport({ ratio: 1 });
    expect((await field.boundingBox())!.y + (await field.boundingBox())!.height).toBeLessThanOrEqual((await bar.boundingBox())!.y);
    await field.blur();
    await expect.poll(() => answers[0]).toBe('إجابة قصيرة');
    await submit.click({ trial: true });
    await submit.press('Enter');
    await page.getByRole('button', { name: 'تسليم نهائي' }).press('Enter');
    await expect.poll(() => submissions).toBe(1);
    await expect(page.locator('.bottom-nav')).toHaveCount(0);
  });
});
