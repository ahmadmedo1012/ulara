import { test, expect } from './fixtures/e2e';
import { ADMIN_USER, FIXED_NOW_ISO } from './fixtures/api-fixtures';
import { MY_INSTITUTION_PROFILE } from './fixtures/institutional-fixtures';
import { authStorageJson, installStatefulApi, statefulJson, statefulOk } from './fixtures/mock-transport';

for (const width of [390, 1440]) {
  test.describe(`learner pickers at ${width}px`, () => {
    test.use({ e2eRole: 'ADMIN', viewport: { width, height: 850 }, reducedMotion: 'reduce' });

    test('enrollment, credential award and training can select active learner 101', async ({ page }, testInfo) => {
      const activePages: number[] = [];
      const learners = Array.from({ length: 101 }, (_, index) => ({
        id: `learner-${index + 1}`, learnerNumber: `TR-${index + 1}`, category: 'TRAINEE',
        fullNameAr: index === 100 ? 'المتدربة رقم مئة وواحد' : `المتدرب ${index + 1}`,
        status: 'ACTIVE', institutionId: 'inst_ulara_demo',
      }));
      await installStatefulApi(page, [
        { pattern: '**/api/v1/me/permissions', method: 'GET',
          fulfill: ({ route }) => statefulOk(route, { capabilities: ['PROGRAMS_MANAGE', 'CREDENTIALS_MANAGE'] }) },
        { pattern: '**/api/v1/academic/learners?*', method: 'GET',
          fulfill: ({ route, url }) => {
            const n = Number(url.searchParams.get('page') ?? '1');
            const limit = Number(url.searchParams.get('limit') ?? '100');
            if (url.searchParams.get('status') === 'ACTIVE') activePages.push(n);
            return statefulJson(route, 200, {
              data: learners.slice((n - 1) * limit, n * limit),
              meta: { page: n, limit, total: learners.length, totalPages: Math.ceil(learners.length / limit) },
            });
          } },
      ]);
      const selectLearner = async (action: string, evidenceName: string) => {
        await page.getByRole('button', { name: action, exact: true }).click();
        const dialog = page.getByRole('dialog');
        const picker = dialog.getByLabel(/الطالب\/المتدرب/);
        await expect(picker.locator('option')).toHaveCount(102);
        await picker.selectOption('learner-101');
        await expect(picker).toHaveValue('learner-101');
        await expect(picker.locator('option:checked')).toContainText('المتدربة رقم مئة وواحد');
        await dialog.screenshot({ path: testInfo.outputPath(evidenceName), animations: 'disabled' });
        await dialog.getByRole('button', { name: 'إلغاء' }).click();
      };
      await page.goto('/institution/students');
      await expect(page.getByRole('button', { name: 'تسجيل بالبرنامج', exact: true })).toBeEnabled();
      expect(activePages).toEqual([]);
      await selectLearner('تسجيل بالبرنامج', 'enrollment.png');
      await selectLearner('منح شهادة', 'credential.png');
      const beforeTraining = [...activePages];
      await page.goto('/institution/training');
      await expect(page.getByRole('button', { name: 'تدريب جديد', exact: true })).toBeEnabled();
      expect(activePages).toEqual(beforeTraining);
      // A reopened picker may use fresh cached options. Age them here to
      // prove this independent route can also start the full walk.
      await page.clock.setFixedTime(new Date(new Date(FIXED_NOW_ISO).getTime() + 31_000));
      await selectLearner('تدريب جديد', 'training.png');
      expect(beforeTraining.slice(0, 2)).toEqual([1, 2]);
      expect(activePages.slice(beforeTraining.length)).toEqual([1, 2]);
    });
  });
}

const fixtureLearner = (id: string, fullNameAr = id, institutionId = 'inst_ulara_demo') => ({
  id, fullNameAr, institutionId, learnerNumber: id, category: 'TRAINEE', status: 'ACTIVE',
});
const firstPage = Array.from({ length: 100 }, (_, i) => fixtureLearner(`learner-${i + 1}`));
const meta = (page: number, total: number) => ({ page, limit: 100, total, totalPages: Math.max(1, Math.ceil(total / 100)) });
const allowPickers = { pattern: '**/api/v1/me/permissions', method: 'GET',
  fulfill: ({ route }: { route: import('@playwright/test').Route }) => statefulOk(route, { capabilities: ['PROGRAMS_MANAGE', 'CREDENTIALS_MANAGE'] }) };
const trainingButton = 'تدريب جديد';

test.describe('lazy learner picker recovery and scope', () => {
  test.use({ e2eRole: 'ADMIN', viewport: { width: 390, height: 850 }, reducedMotion: 'reduce' });

  for (const invalid of ['malformed meta', 'repeated page'] as const) {
    test(`fails visibly on ${invalid} and Retry starts from page one`, async ({ page }, testInfo) => {
      let retry = false;
      const requests: number[] = [];
      await installStatefulApi(page, [allowPickers, {
        pattern: '**/api/v1/academic/learners?*', method: 'GET',
        fulfill: ({ route, url }) => {
          if (url.searchParams.get('status') !== 'ACTIVE') return route.fallback();
          const n = Number(url.searchParams.get('page'));
          requests.push(n);
          if (retry) return statefulJson(route, 200, { data: [fixtureLearner('recovered')], meta: meta(n, 1) });
          if (invalid === 'malformed meta') return statefulJson(route, 200, { data: firstPage, meta: { ...meta(n, 250), totalPages: '3' } });
          return statefulJson(route, 200, { data: firstPage, meta: meta(n, 250) });
        },
      }]);
      await page.goto('/institution/training');
      await expect(page.getByRole('button', { name: trainingButton, exact: true })).toBeEnabled();
      expect(requests).toEqual([]);
      await page.getByRole('button', { name: trainingButton, exact: true }).click();
      const dialog = page.getByRole('dialog');
      await expect(dialog.getByRole('alert')).toContainText('تعذّر تحميل المتعلمين النشطين.');
      await expect(dialog.getByRole('button', { name: 'تخطيط', exact: true })).toBeDisabled();
      await expect(dialog.getByRole('button', { name: 'إلغاء', exact: true })).toBeEnabled();
      await expect(dialog.getByRole('combobox')).toHaveCount(0);
      const initial = invalid === 'malformed meta' ? [1] : [1, 2];
      expect(requests).toEqual(initial);
      await dialog.screenshot({ path: testInfo.outputPath('retry.png'), animations: 'disabled' });
      retry = true;
      await dialog.getByRole('button', { name: 'إعادة المحاولة', exact: true }).click();
      const picker = dialog.getByLabel(/الطالب\/المتدرب/);
      await picker.selectOption('recovered');
      await expect(picker).toHaveValue('recovered');
      expect(requests).toEqual([...initial, 1]);
    });
  }

  test('drops a delayed prior-institution result without walking its next page', async ({ page, context }, testInfo) => {
    const { id, name, nameEn, slug } = MY_INSTITUTION_PROFILE.institution;
    const first = { id, name, nameEn, slug };
    const second = { id: 'picker-fixture-b', name: 'جامعة الاختبار الثانية', nameEn: null, slug: 'picker-fixture-b' };
    const memberships = [first, second].map((inst) => ({ institutionId: inst.id, name: inst.name, nameEn: inst.nameEn, slug: inst.slug, role: 'ADMIN', isActive: true }));
    const auth = (inst: typeof first | typeof second) => ({ ...ADMIN_USER, memberships, currentInstitution: inst, membershipRole: 'ADMIN' });
    await context.addInitScript((json) => localStorage.setItem('ula-auth', json), authStorageJson(ADMIN_USER, 'picker-a', true));
    let selected: typeof first | typeof second = first;
    const authorization = () => selected === first ? 'picker-a' : 'picker-b';
    await page.route('**/api/v1/auth/refresh', (route) => route.fulfill({ json: { data: { user: auth(selected), accessToken: authorization() } } }));
    await page.route('**/api/v1/auth/me', (route) => route.fulfill({ json: { data: auth(selected) } }));
    await page.route('**/api/v1/auth/select-institution', async (route) => {
      expect(route.request().postDataJSON()).toEqual({ institutionId: second.id });
      selected = second;
      await route.fulfill({ json: { data: { user: auth(second), accessToken: authorization() } } });
    });
    const activeReads: Array<[string | undefined, number]> = [];
    let release!: () => void;
    const gate = new Promise<void>((resolve) => { release = resolve; });
    let delivered = false;
    await installStatefulApi(page, [allowPickers, {
      pattern: '**/api/v1/academic/learners?*', method: 'GET',
      fulfill: async ({ route, url }) => {
        if (url.searchParams.get('status') !== 'ACTIVE') return route.fallback();
        const token = (await route.request().allHeaders()).authorization;
        const n = Number(url.searchParams.get('page'));
        activeReads.push([token, n]);
        if (token === 'Bearer picker-b') return statefulJson(route, 200, {
          data: [fixtureLearner('B-only', 'متعلم المؤسسة الثانية', second.id)], meta: meta(n, 1),
        });
        await gate;
        await statefulJson(route, 200, { data: firstPage.map((row) => ({ ...row, fullNameAr: 'اسم متأخر من المؤسسة الأولى' })), meta: meta(n, 101) });
        delivered = true;
      },
    }]);
    try {
      await page.goto('/institution/training');
      const button = page.getByRole('button', { name: trainingButton, exact: true });
      const switcher = page.getByRole('button', { name: 'المؤسسة الحالية', exact: true });
      await expect(switcher).toHaveAttribute('aria-description', first.name);
      await expect(button).toBeEnabled();
      expect(activeReads).toEqual([]);
      await button.click();
      const dialog = page.getByRole('dialog');
      await expect(dialog.getByRole('status')).toContainText('جارٍ تحميل المتعلمين النشطين');
      await expect.poll(() => activeReads).toEqual([['Bearer picker-a', 1]]);
      // Trigger the real switch control in place while the modal backdrop
      // owns pointer input; the auth endpoint and store transition still run.
      await switcher.evaluate((el: HTMLButtonElement) => el.click());
      const menu = page.getByRole('menu', { name: 'تبديل المؤسسة' });
      await menu.getByRole('menuitem', { name: new RegExp(second.name) }).evaluate((el: HTMLElement) => el.click());
      await expect(switcher).toHaveAttribute('aria-description', second.name);
      await expect(dialog).toHaveCount(0);
      await expect(button).toBeEnabled();
      expect(activeReads).toEqual([['Bearer picker-a', 1]]);
      await button.click();
      const picker = dialog.getByLabel(/الطالب\/المتدرب/);
      await expect(picker.locator('option')).toHaveCount(2);
      await picker.selectOption('B-only');
      const late = page.waitForResponse((response) => response.url().includes('/academic/learners?') && response.request().headers().authorization === 'Bearer picker-a');
      release();
      await (await late).finished();
      await expect.poll(() => delivered).toBe(true);
      await expect(picker).toHaveValue('B-only');
      await expect(picker.locator('option')).toHaveCount(2);
      await expect(picker.locator('option')).not.toContainText(['اسم متأخر من المؤسسة الأولى']);
      expect(activeReads).toEqual([['Bearer picker-a', 1], ['Bearer picker-b', 1]]);
      await dialog.screenshot({ path: testInfo.outputPath('second-scope.png'), animations: 'disabled' });
    } finally {
      release();
    }
  });
});
