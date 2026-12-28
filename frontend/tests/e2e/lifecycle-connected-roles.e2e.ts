import { expect, test } from './fixtures/e2e';
import { installMockApi, seedSession } from './fixtures/mock-transport';

const matrix = [[390, 844], [430, 932], [768, 1024], [1024, 768], [1440, 900], [1920, 1080]] as const;
const chapters = ['structure', 'offering', 'attendance', 'materials', 'assessment', 'results'];
const variants = [[], [], ['student-schedule'], ['student-materials'], ['student-exams'], ['teacher-grades', 'admin-reports']];

for (const [width, height] of matrix) {
  test(`lifecycle views, progress and role boundaries at ${width} × ${height}`, async ({ browser }) => {
    const touch = width < 900;
    const reducedMotion = width === 430 || width === 1920 ? 'reduce' : 'no-preference';
    const context = await browser.newContext({ baseURL: process.env.ULARA_E2E_BASE_URL ?? 'http://localhost:5173', viewport: { width, height }, hasTouch: touch, reducedMotion });
    try {
      await context.addInitScript(() => sessionStorage.setItem('ulara-intro-skip', '1'));
      await installMockApi(context);
      await seedSession(context, null, { theme: width === 430 || width === 1440 ? 'dark' : 'light' });
      const page = await context.newPage();
      await page.goto('/');
      expect(await page.evaluate(() => [innerWidth, innerHeight, matchMedia('(pointer: coarse)').matches])).toEqual([width, height, touch]);
      const lifecycle = page.locator('#university-lifecycle');
      const stage = lifecycle.locator('.terminal-story-stage');
      const drawing = stage.getByRole('img');
      const panel = lifecycle.getByRole('group', { name: 'محطّات رحلة المقرّر' });
      const steps = panel.getByRole('button');
      const previous = lifecycle.getByRole('button', { name: 'المحطّة السابقة' });
      const next = lifecycle.getByRole('button', { name: 'المحطّة التالية' });
      await expect(previous).toBeDisabled();
      const pinned = !touch && reducedMotion === 'no-preference';
      // Wide screens pin it their own way; other screens hold it, unless motion is reduced.
      await expect(stage).toHaveCSS('position', reducedMotion === 'reduce' ? 'static' : 'sticky');
      const scenes = new Set<string>();
      // A held stage follows the scroll, so start inside the hold, as a reader would be.
      if (!pinned && reducedMotion !== 'reduce') await stage.evaluate(el => window.scrollTo({ top: scrollY + el.parentElement!.getBoundingClientRect().top - (Number.parseFloat(getComputedStyle(el).top) || 0) + 60, behavior: 'instant' }));
      for (const [index, chapter] of chapters.entries()) {
        const step = steps.nth(index);
        if (touch) await step.tap();
        else await step.press('Enter');
        await expect(step).toHaveAttribute('aria-pressed', 'true');
        await expect(stage).toHaveAttribute('data-story-chapter', chapter);
        await expect(stage.getByText('CS-201', { exact: true })).toBeVisible();
        await expect(drawing).toBeVisible();
        const material = drawing.locator('.story-draft-figure');
        const original = await material.innerHTML();
        scenes.add(original);
        if (pinned) await expect.poll(() => stage.evaluate(el => el.getBoundingClientRect().bottom - innerHeight)).toBeLessThanOrEqual(1);
        if (process.env.ULARA_STORY_PROOF) {
          if (!pinned) await stage.evaluate(el => {
            const header = document.querySelector('header.tl-header')?.getBoundingClientRect().bottom ?? 0;
            window.scrollTo({ top: scrollY + el.getBoundingClientRect().top - header - 12, behavior: 'instant' });
          });
          await page.screenshot({ path: `${process.env.ULARA_STORY_PROOF}/${width}-stage-${index + 1}.png`, animations: 'disabled' });
        }
        for (const [choice, seat] of (variants[index] ?? []).entries()) {
          const action = lifecycle.getByRole('group', { name: 'مناظير هذه المحطّة' }).getByRole('button').nth(choice + 1);
          if (touch) await action.tap();
          else await action.press('Enter');
          await expect(drawing).toHaveAttribute('data-academic-diagram', seat);
          expect(await material.innerHTML()).not.toBe(original);
        }
        if (reducedMotion === 'reduce') await expect(material).toHaveCSS('animation-name', 'none');
      }
      expect(scenes.size).toBe(6);
      await expect(next).toBeDisabled();
      await previous.press('Enter');
      await expect(stage).toHaveAttribute('data-story-chapter', 'assessment');
      await next.press('Enter');
      await expect(stage).toHaveAttribute('data-story-chapter', 'results');
      if (pinned) {
        const end = await page.evaluate(() => scrollY);
        await page.evaluate(() => window.scrollBy({ top: -innerHeight, behavior: 'instant' }));
        await expect.poll(() => page.evaluate(() => scrollY)).toBeLessThan(end);
        await expect(stage).not.toHaveAttribute('data-story-chapter', 'results');
      }
      const roles = page.locator('#connected-roles');
      const tabs = roles.getByRole('tab');
      await expect(roles.getByText('السياق الأكاديمي المشترك')).toBeVisible();
      const resultMode = roles.getByRole('button', { name: 'النتائج والتقارير' });
      if (touch) await resultMode.tap();
      else await resultMode.press('Enter');
      await tabs.first().focus();
      for (const [index, scope] of [/حساب الطالب وحده/, /الشُّعبة المكلّف بتدريسها/, /المؤسّسة، وفق الصلاحيات/].entries()) {
        const role = roles.getByRole('tabpanel');
        await expect(tabs.nth(index)).toBeFocused();
        await expect(role.locator('.terminal-role-scope')).toHaveText(scope);
        await expect(role.getByRole('img')).toBeVisible();
        await expect(role.getByRole('img').locator('.story-draft-boundary')).toHaveCSS('stroke-width', '1.75px');
        if (process.env.ULARA_STORY_PROOF) await roles.locator('.terminal-role-board').screenshot({ path: `${process.env.ULARA_STORY_PROOF}/${width}-role-${index + 1}.png`, animations: 'disabled' });
        if (index !== 2) await page.keyboard.press('ArrowLeft');
      }
      await expect(roles.getByRole('img')).toHaveAccessibleName(/لا يعرض كشف درجات الطلاب/);
      await page.keyboard.press('Home');
      await expect(tabs.first()).toBeFocused();
      expect(await page.locator('html').evaluate(el => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
      const buttonSizing = await page.locator('#university-lifecycle button, #connected-roles button').evaluateAll(nodes => nodes.every(node => {
        const rect = node.getBoundingClientRect();
        return rect.height >= 43 && rect.left >= 0 && rect.right <= innerWidth;
      }));
      expect(buttonSizing).toBe(true);
    } finally {
      await context.close();
    }
  });
}
