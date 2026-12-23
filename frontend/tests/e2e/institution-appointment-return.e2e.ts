import { ROUTES } from '../../src/lib/routes';
import { test, expect } from './fixtures/e2e';
import { ADMIN_USER, FIXED_NOW_ISO } from './fixtures/api-fixtures';
import { INSTITUTION_PEOPLE_PAGE, MY_INSTITUTION_PROFILE, POSITION_TEMPLATES_CATALOG } from './fixtures/institutional-fixtures';
import { authStorageJson, installMockApi, installStatefulApi, statefulJson } from './fixtures/mock-transport';

const person = INSTITUTION_PEOPLE_PAGE.data[0]!;
const position = POSITION_TEMPLATES_CATALOG.find(({ code }) => code === 'DEAN')!;
const { id: institutionId, name, nameEn, slug } = MY_INSTITUTION_PROFILE.institution;
const institutionA = { id: institutionId, name, nameEn, slug };
const institutionB = { id: 'registrar_fixture_b', name: 'جامعة الاختبار الثانية', nameEn: 'Second fixture institution', slug: 'registrar-fixture-b' };
const memberships = [institutionA, institutionB].map((institution) => ({
  institutionId: institution.id, name: institution.name, nameEn: institution.nameEn,
  slug: institution.slug, role: 'ADMIN', isActive: true,
}));
const session = (institution: typeof institutionA) => ({
  ...ADMIN_USER, memberships, currentInstitution: institution, membershipRole: 'ADMIN',
});
const scopeTokens = { first: 'registrar-fixture-a', second: 'registrar-fixture-b' };
const signalGate = () => {
  let release!: () => void;
  const promise = new Promise<void>((resolve) => { release = resolve; });
  return { promise, release };
};
const appointment = {
  id: 'appt_1', institutionId, personId: person.id, positionId: position.id, person, position,
  status: 'ACTIVE', acting: false, startDate: '2024-01-01', decisionNumber: 'REG-2024-021',
  createdAt: '2024-01-01', updatedAt: '2024-01-01',
};

// This session may read the selected institution but has no appointment write grants.
test.use({ e2eRole: 'ADMIN', themeSeed: 'light', reducedMotion: 'reduce', viewport: { width: 1280, height: 800 } });

test('returns to the filtered appointment register and isolates an in-place institution switch', async ({ page, context }) => {
  await context.addInitScript((auth) => localStorage.setItem('ula-auth', auth), authStorageJson(ADMIN_USER, 'registrar-fixture', true));
  await installMockApi(page, {
    sessionUser: ADMIN_USER, selectedInstitution: true,
    overrides: [
      { method: 'GET', path: '/me/capabilities', json: { data: [] } },
      { method: 'GET', path: `/institutional/appointments/${appointment.id}`, json: { data: appointment } },
    ],
  });
  let selectedInstitution = institutionA;
  await page.route('**/api/v1/auth/refresh', (route) => route.fulfill({ json: { data: {
    user: session(selectedInstitution), accessToken: selectedInstitution === institutionA ? scopeTokens.first : scopeTokens.second,
  } } }));
  await page.route('**/api/v1/auth/me', (route) => route.fulfill({ json: { data: session(selectedInstitution) } }));
  await page.route('**/api/v1/auth/select-institution', async (route) => {
    const next = selectedInstitution === institutionA ? institutionB : institutionA;
    expect(route.request().postDataJSON()).toEqual({ institutionId: next.id });
    selectedInstitution = next;
    const accessToken = next === institutionA ? scopeTokens.first : scopeTokens.second;
    await route.fulfill({ json: { data: { user: session(next), accessToken } } });
  });
  const secondInstitutionQueries: Array<{ status: string | null; page: string | null }> = [];
  const secondDecision = 'REG-B-001';
  const lateDecision = 'REG-A-LATE';
  const finishReadA = signalGate();
  const finishReadB = signalGate();
  let holdActiveReadA = false;
  let lateReadPending = false;
  let lateReadDelivered = false;
  await installStatefulApi(page, [{
    method: 'GET', pattern: '**/institutional/appointments?*',
    fulfill: async ({ route, url }) => {
      if (!url.pathname.endsWith('/institutional/appointments')) return route.fallback();
      const pageNumber = Number(url.searchParams.get('page') || '1');
      const status = url.searchParams.get('status');
      if ((await route.request().allHeaders()).authorization === `Bearer ${scopeTokens.second}`) {
        secondInstitutionQueries.push({ status, page: url.searchParams.get('page') });
        await finishReadB.promise;
        return statefulJson(route, 200, { data: [{ ...appointment, institutionId: institutionB.id, decisionNumber: secondDecision }],
          meta: { page: pageNumber, limit: 20, total: 21, totalPages: 2 } });
      }
      if (holdActiveReadA && status === 'ACTIVE' && pageNumber === 2) {
        holdActiveReadA = false;
        lateReadPending = true;
        await finishReadA.promise;
        await statefulJson(route, 200, { data: [{ ...appointment, decisionNumber: lateDecision }],
          meta: { page: 2, limit: 20, total: 21, totalPages: 2 } });
        lateReadDelivered = true;
        return;
      }
      const firstPage = Array.from({ length: 20 }, (_, index) => ({
        ...appointment, id: `appt_first_${index}`, decisionNumber: `REG-2024-${String(index + 1).padStart(3, '0')}`,
      }));
      const data = pageNumber === 2 ? [appointment] : firstPage;
      return statefulJson(route, 200, { data, meta: { page: pageNumber, limit: 20, total: status === 'ACTIVE' ? 21 : 22, totalPages: 2 } });
    },
  }]);
  const writes: string[] = [];
  const listRequests: string[] = [];
  page.on('request', (request) => {
    const url = new URL(request.url());
    if (url.pathname.includes('/institutional/appointments')) {
      if (request.method() !== 'GET') writes.push(request.method());
      else if (url.pathname.endsWith('/institutional/appointments')) listRequests.push(url.search);
    }
  });
  await page.goto(ROUTES.institutionPositions);
  const filter = page.getByRole('combobox', { name: 'تصفية بحالة التعيين' });
  await filter.selectOption('ACTIVE');
  await expect.poll(() => listRequests.some((q) => new URLSearchParams(q).get('status') === 'ACTIVE')).toBe(true);
  const pageTwo = page.getByRole('button', { name: 'الصفحة 2', exact: true });
  await pageTwo.click();
  await expect(pageTwo).toHaveAttribute('aria-current', 'page');
  const row = page.getByRole('table', { name: 'سجل التعيينات' }).getByRole('button').filter({ hasText: appointment.decisionNumber });
  await expect(row).toBeVisible();
  await row.click();
  await expect(page).toHaveURL(new RegExp(`/institution/appointments/${appointment.id}$`));
  await expect(page.getByRole('heading', { name: position.titleAr })).toBeVisible();
  await expect(page.getByText(person.fullNameAr, { exact: true })).toBeVisible();
  await expect(page.getByText(appointment.decisionNumber, { exact: true })).toBeVisible();
  await page.goBack();
  await expect(page).toHaveURL(new RegExp(`${ROUTES.institutionPositions}$`));
  await expect(filter).toBeVisible();
  await expect(filter).toHaveValue('ACTIVE');
  await expect(pageTwo).toHaveAttribute('aria-current', 'page');
  await expect(row).toBeVisible();

  // A new list visit is distinct from returning to an existing history entry.
  await page.goForward();
  await expect(page.getByRole('heading', { name: position.titleAr })).toBeVisible();
  await page.getByRole('link', { name: 'المناصب والتعيينات', exact: true }).click();
  await expect(filter).toHaveValue('');
  await expect(page.getByRole('button', { name: 'الصفحة 1', exact: true })).toHaveAttribute('aria-current', 'page');
  await page.goBack();
  await expect(page.getByRole('heading', { name: position.titleAr })).toBeVisible();
  // Make the cached A page stale so Back starts a genuine same-scope
  // refetch while retaining the previous Active/page 2 register state.
  await page.clock.setFixedTime(new Date(new Date(FIXED_NOW_ISO).getTime() + 31_000));
  holdActiveReadA = true;
  await page.goBack();
  await expect(filter).toHaveValue('ACTIVE');
  await expect(pageTwo).toHaveAttribute('aria-current', 'page');
  await expect.poll(() => lateReadPending).toBe(true);
  const switcher = page.getByRole('button', { name: 'المؤسسة الحالية', exact: true });
  const menu = page.getByRole('menu', { name: 'تبديل المؤسسة' });
  const register = page.getByRole('table', { name: 'سجل التعيينات' });
  await expect(switcher).toHaveAttribute('aria-description', institutionA.name);
  try {
    await switcher.click();
    await menu.getByRole('menuitem', { name: new RegExp(institutionB.name) }).click();
    await expect(switcher).toHaveAttribute('aria-description', institutionB.name);
    await expect(page).toHaveURL(new RegExp(`${ROUTES.institutionPositions}$`));
    await expect.poll(() => secondInstitutionQueries[0]).toEqual({ status: null, page: '1' });
    await expect(filter).toHaveValue('');
    await expect(row).toHaveCount(0);
    finishReadA.release();
    await expect.poll(() => lateReadDelivered).toBe(true);
    await expect(page.getByText(lateDecision, { exact: true })).toHaveCount(0);
  } finally {
    finishReadA.release();
    finishReadB.release();
  }
  await expect(page.getByRole('button', { name: 'الصفحة 1', exact: true })).toHaveAttribute('aria-current', 'page');
  await expect(register.getByText(secondDecision, { exact: true })).toBeVisible();
  expect(secondInstitutionQueries.every(({ status, page }) => status === null && page === '1')).toBe(true);

  await switcher.click();
  await menu.getByRole('menuitem', { name: new RegExp(institutionA.name) }).click();
  await expect(switcher).toHaveAttribute('aria-description', institutionA.name);
  await expect(filter).toHaveValue('ACTIVE');
  await expect(pageTwo).toHaveAttribute('aria-current', 'page');
  await expect(row).toBeVisible();
  await expect(register.getByText(secondDecision, { exact: true })).toHaveCount(0);
  await expect(page.getByText(lateDecision, { exact: true })).toHaveCount(0);
  expect(writes).toEqual([]);
});
