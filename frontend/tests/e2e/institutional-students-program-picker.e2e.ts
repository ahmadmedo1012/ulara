import { test, expect } from './fixtures/e2e';
import { installStatefulApi, statefulJson, statefulOk } from './fixtures/mock-transport';

const programAt = (n: number) => ({
  id: `academic-program-${n}`, nameAr: `برنامج الاختبار ${n}`, code: `STUDY-${n}`, status: n === 101 ? 'APPROVED' : 'ACTIVE', kind: 'ACADEMIC',
});
const programs = Array.from({ length: 101 }, (_, i) => programAt(i + 1));
const learner = { id: 'test-learner', learnerNumber: 'ST-101', fullNameAr: 'طالب الاختبار', status: 'ACTIVE', category: 'STUDENT' };
const lastProgram = programAt(101);

for (const width of [390, 1440]) {
  test.describe(`Students program options at ${width}px`, () => {
    test.use({ e2eRole: 'ADMIN', viewport: { width, height: 850 }, reducedMotion: 'reduce' });

    test('enrolls with page two, searches for an award, and still awards without a program', async ({ page }, info) => {
      const reads: Array<{ page: number; limit: number; status: string | null; q: string }> = [];
      const enrollmentBodies: unknown[] = [];
      const awardBodies: unknown[] = [];
      let releasePageTwo!: () => void;
      const waitForPageTwo = new Promise<void>((resolve) => { releasePageTwo = resolve; });
      await installStatefulApi(page, [{
        method: 'GET', pattern: '**/api/v1/me/permissions', fulfill: ({ route }) => statefulOk(route, { capabilities: ['PROGRAMS_MANAGE', 'CREDENTIALS_MANAGE'] }),
      }, {
        method: 'GET', pattern: '**/api/v1/academic/programs?**', fulfill: async ({ route, url }) => {
          const n = Number(url.searchParams.get('page') ?? 1);
          const limit = Number(url.searchParams.get('limit') ?? 20);
          const status = url.searchParams.get('status');
          const q = url.searchParams.get('q') ?? '';
          reads.push({ page: n, limit, status, q });
          if (n === 2) await waitForPageTwo;
          const rows = programs.filter((program) => (!status || program.status === status) && (program.code.includes(q) || program.nameAr.includes(q)));
          return statefulJson(route, 200, { data: rows.slice((n - 1) * limit, n * limit), meta: { page: n, limit, total: rows.length, totalPages: Math.max(1, Math.ceil(rows.length / limit)) } });
        },
      }, {
        method: 'GET', pattern: '**/api/v1/academic/learners?**', fulfill: ({ route }) => statefulJson(route, 200, { data: [learner], meta: { page: 1, limit: 100, total: 1, totalPages: 1 } }),
      }, {
        method: 'POST', pattern: '**/api/v1/academic/program-enrollments', fulfill: ({ route }) => {
          enrollmentBodies.push(route.request().postDataJSON());
          return statefulJson(route, 201, { data: { id: 'enrollment-1' } });
        },
      }, {
        method: 'POST', pattern: '**/api/v1/academic/credentials/award', fulfill: ({ route }) => {
          awardBodies.push(route.request().postDataJSON());
          return statefulJson(route, 201, { data: { id: `credential-${awardBodies.length}` } });
        },
      }]);
      await page.goto('/institution/students');
      const openEnroll = page.getByRole('button', { name: 'تسجيل بالبرنامج', exact: true });
      const openAward = page.getByRole('button', { name: 'منح شهادة', exact: true });
      await expect(openEnroll).toBeEnabled();
      expect(reads).toEqual([]);
      await openEnroll.click();
      const enroll = page.getByRole('dialog', { name: 'تسجيل طالب/متدرب في برنامج', exact: true });
      const learnerField = enroll.getByRole('combobox', { name: 'الطالب/المتدرب', exact: true });
      const programField = enroll.getByRole('combobox', { name: 'البرنامج', exact: true });
      await learnerField.selectOption(learner.id);
      await programField.selectOption('academic-program-100');
      try {
        await enroll.getByRole('button', { name: 'الصفحة 2', exact: true }).click({ timeout: 5_000 });
        await expect(enroll.getByText('جارٍ تحميل قائمة البرامج…')).toBeVisible();
        await expect(programField).toHaveValue('academic-program-100');
        await expect(programField.locator('option[value="academic-program-99"]')).toHaveCount(0);
        await expect(learnerField).toHaveValue(learner.id);
      } finally { releasePageTwo(); }
      await programField.selectOption(lastProgram.id);
      await expect(programField).toHaveValue(lastProgram.id);
      await expect(learnerField).toHaveValue(learner.id);
      await enroll.screenshot({ path: info.outputPath(`${width}-enroll-program-101.png`), animations: 'disabled' });
      await enroll.getByRole('button', { name: 'تسجيل', exact: true }).click();
      await expect(enroll).toHaveCount(0);
      expect(enrollmentBodies).toEqual([{ learnerProfileId: learner.id, programId: lastProgram.id }]);

      await openAward.click();
      const award = page.getByRole('dialog', { name: 'منح شهادة', exact: true });
      const awardLearner = award.getByRole('combobox', { name: 'الطالب/المتدرب', exact: true });
      const awardType = award.getByRole('combobox', { name: 'نوع الشهادة', exact: true });
      const awardProgram = award.getByRole('combobox', { name: 'البرنامج', exact: true });
      const search = award.getByRole('searchbox', { name: 'البحث عن برنامج', exact: true });
      await awardLearner.selectOption(learner.id);
      await awardType.selectOption('BACHELOR');
      await awardProgram.selectOption('academic-program-100');
      await search.fill(lastProgram.code);
      await expect.poll(() => reads.at(-1)).toEqual({ page: 1, limit: 100, status: null, q: lastProgram.code });
      await expect(awardProgram).toHaveValue('academic-program-100');
      await awardProgram.selectOption(lastProgram.id);
      await expect(awardLearner).toHaveValue(learner.id);
      await expect(awardType).toHaveValue('BACHELOR');
      await award.screenshot({ path: info.outputPath(`${width}-award-program-101.png`), animations: 'disabled' });
      await award.getByRole('button', { name: 'منح', exact: true }).click();
      await expect(award).toHaveCount(0);
      expect(awardBodies).toEqual([{ learnerProfileId: learner.id, credentialTypeCode: 'BACHELOR', programId: lastProgram.id }]);

      await openAward.click();
      await expect(search).toHaveValue('');
      await expect(awardProgram).toHaveValue('');
      await awardLearner.selectOption(learner.id);
      await awardType.selectOption('BACHELOR');
      await award.getByRole('button', { name: 'منح', exact: true }).click();
      await expect(award).toHaveCount(0);
      expect(awardBodies.at(-1)).toEqual({ learnerProfileId: learner.id, credentialTypeCode: 'BACHELOR' });
      expect(reads.some(({ page, q }) => page === 2 && q === '')).toBe(true);
      expect(reads.every(({ status, limit }) => status === null && limit === 100)).toBe(true);
    });
  });
}
