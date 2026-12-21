import { test, expect } from './fixtures/e2e';
import { seedSession } from './fixtures/mock-transport';

const legacyCaptures = /\/media\/r453\/(story|product)\//;
const viewports = [[390, 844], [430, 932], [768, 1024], [1024, 768], [1440, 900], [1920, 1080]] as const;

for (const [width, height] of viewports) {
  test(`academic drawings on a ${width} × ${height} homepage`, async ({ page }) => {
    const requests: string[] = [];
    page.on('request', request => { if (legacyCaptures.test(request.url())) requests.push(request.url()); });
    const motion = width === 430 || width === 768 ? 'reduce' : 'no-preference';
    const theme = width === 430 || width === 1440 ? 'dark' : 'light';
    await page.setViewportSize({ width, height });
    await page.emulateMedia({ reducedMotion: motion });
    await seedSession(page, null, { theme });
    await page.goto('/');
    await expect(page.locator('html')).toHaveAttribute('data-theme', theme);

    const atlas = page.locator('#r453-capabilities');
    await expect(atlas.locator('ul li')).toHaveCount(18);
    await expect(atlas.locator('[data-academic-diagram=atlas-organization]')).toBeVisible();
    await atlas.getByRole('button', { name: 'التواصل', exact: true }).press('Enter');
    await expect(atlas.getByRole('img', { name: /تنبيهاته ومحادثاته/ })).toBeVisible();

    const entries = page.locator('#pillars');
    await expect(entries.getByRole('img')).toHaveCount(3);
    await expect(entries.getByRole('img', { name: /الطلاب|الطالب/ }).first()).toBeVisible();
    await expect(entries.getByRole('link', { name: 'سجّل كطالب' })).toHaveAttribute('href', '/auth/register');
    await expect(entries.getByRole('link', { name: 'تواصل بشأن جامعتك' })).toHaveAttribute('href', '#contact');

    const journey = page.getByRole('region', { name: 'خطوات العمل على أُلارا' });
    const journeyScenes = [
      ['نسّق الحضور والجداول', 'SESSION', ['موعد الجلسة', 'قائمة الشُّعبة', 'إثبات الحضور']],
      ['سلّم المحاضرات والمواد', 'LEARNING', ['محتوى الشُّعبة', 'المحاضرة', 'ملفّات المقرّر']],
      ['أدِر الاختبارات والواجبات', 'ASSESSMENT', ['نشر المطلوب', 'تسليم الطالب', 'تصحيح المدرّس']],
      ['حلّل الدرجات والتقارير', 'REPORTS', ['نطاق الشُّعبة', 'الحضور والدرجات', 'مؤشّرات إجمالية']],
    ] as const;
    const activeDrawing = journey.locator('.tl-feature-frame[data-current="true"]');
    const art = activeDrawing.locator('svg');
    const journeys = new Set<string>();
    for (const [index, [title, code, labels]] of journeyScenes.entries()) {
      const control = journey.getByRole('button', { name: `0${index + 1}، ${title}`, exact: true });
      if (index > 0) await control.click();
      await expect(control).toHaveAttribute('aria-pressed', 'true');
      await expect(journey.getByRole('heading', { name: title })).toBeVisible();
      await expect(activeDrawing).toHaveCount(1);
      await expect(activeDrawing).toHaveCSS('opacity', '1');
      await expect(art).toBeVisible();
      await expect(activeDrawing.locator('.tl-feature-art-meta bdi')).toHaveText(`ULARA / ${code}`);
      await expect(activeDrawing.locator('.tl-feature-point text')).toHaveText(['01', '02', '03']);
      const legend = activeDrawing.getByRole('list', { name: 'العناصر في المخطّط' });
      await expect(legend.locator('bdi')).toHaveText(['01', '02', '03']);
      await expect(legend.getByRole('listitem')).toHaveText(labels.map((label, i) => `0${i + 1}${label}`));
      journeys.add(await art.innerHTML());
    }
    expect(journeys.size).toBe(4);

    const modules = page.locator('#r453-features');
    const moduleTabs = modules.getByRole('tab');
    for (const [index, seat] of ['student', 'teacher', 'admin', 'campus'].entries()) {
      await moduleTabs.nth(index).press('Enter');
      const panel = modules.getByRole('tabpanel');
      await expect(panel.locator(`[data-academic-diagram=module-${seat}]`)).toBeVisible();
      await expect(panel.getByRole('link')).toHaveAttribute('href', '/capabilities');
    }

    const lifecycle = page.locator('#university-lifecycle');
    const stages = lifecycle.getByRole('group', { name: 'محطّات رحلة المقرّر' }).getByRole('button');
    const courseCode = lifecycle.getByText('CS-201', { exact: true });
    await expect(courseCode).toBeVisible();
    for (const [index, seat] of ['structure', 'admin-offering', 'teacher-attendance', 'student-lectures', 'teacher-assignments', 'student-results'].entries()) {
      await stages.nth(index).click();
      await expect(stages.nth(index)).toHaveAttribute('aria-pressed', 'true');
      await expect(lifecycle.locator(`[data-academic-diagram=${seat}]`)).toBeVisible();
      await expect(courseCode).toBeVisible();
    }
    await lifecycle.getByRole('button', { name: 'التقرير', exact: true }).click();
    await expect(lifecycle.getByRole('img', { name: /لا يعرض كشف درجات الطلاب/ })).toBeVisible();
    if (motion === 'reduce') await expect(lifecycle.locator('.story-draft-figure')).toHaveCSS('animation-name', 'none');

    const roles = page.locator('#connected-roles');
    const tabs = roles.getByRole('tab');
    await expect(roles.getByText('CS-201', { exact: true })).toBeVisible();
    await expect(roles.locator('[data-academic-diagram=student-course]')).toBeVisible();
    await roles.getByRole('button', { name: 'النتائج والتقارير' }).click();
    await expect(roles.getByRole('img', { name: /نتيجته الخاصة/ })).toBeVisible();
    await tabs.first().focus();
    await page.keyboard.press('ArrowLeft');
    await expect(tabs.nth(1)).toBeFocused();
    await expect(roles.getByRole('img', { name: /الشُّعبة التي يدرّسها/ })).toBeVisible();
    await page.keyboard.press('End');
    await expect(tabs.nth(2)).toBeFocused();
    await expect(roles.getByRole('img', { name: /لا يعرض كشف درجات الطلاب/ })).toBeVisible();

    await expect(page.locator('img[src*="/media/r453/product/"], img[src*="/media/r453/story/"], source[srcset*="/media/r453/product/"], source[srcset*="/media/r453/story/"]')).toHaveCount(0);
    expect(requests).toEqual([]);
    expect(await page.locator('html').evaluate(root => root.scrollWidth - root.clientWidth)).toBeLessThanOrEqual(1);
  });
}
