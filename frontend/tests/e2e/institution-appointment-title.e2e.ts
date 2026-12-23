import { ROUTES } from '../../src/lib/routes';
import { test, expect } from './fixtures/e2e';
import { ADMIN_USER } from './fixtures/api-fixtures';
import { INSTITUTION_PEOPLE_PAGE, MY_INSTITUTION_PROFILE, POSITION_TEMPLATES_CATALOG } from './fixtures/institutional-fixtures';
import { authStorageJson, installMockApi } from './fixtures/mock-transport';

const template = POSITION_TEMPLATES_CATALOG.find(({ code }) => code === 'DEAN')!;
const { id, code, titleAr } = template;
const person = INSTITUTION_PEOPLE_PAGE.data[0]!;
const appointment = {
  id: 'appt_acting_mobile', institutionId: MY_INSTITUTION_PROFILE.institution.id,
  positionId: id, position: { id, code, titleAr }, personId: person.id, person,
  acting: true, status: 'ACTIVE', decisionNumber: 'REG-MOBILE-ACTING', startDate: '2025-01-01',
  createdAt: '2025-01-01', updatedAt: '2025-01-01',
};

test.use({ e2eRole: 'ADMIN', themeSeed: 'light', reducedMotion: 'reduce', viewport: { width: 390, height: 844 } });

test('shows the joined appointment title and acting marker before the matching catalog loads', async ({ page, context }) => {
  await context.addInitScript((auth) => localStorage.setItem('ula-auth', auth), authStorageJson(ADMIN_USER, 'registrar-title-fixture', true));
  await installMockApi(page, {
    sessionUser: ADMIN_USER, selectedInstitution: true,
    overrides: [
      { method: 'GET', path: '/me/capabilities', json: { data: [] } },
      { method: 'GET', path: '/institutional/appointments', json: { data: [appointment], meta: { page: 1, limit: 20, total: 1, totalPages: 1 } } },
      { method: 'GET', path: `/institutional/appointments/${appointment.id}`, json: { data: appointment } },
    ],
  });
  let releaseCatalog!: () => void;
  const catalogGate = new Promise<void>((release) => { releaseCatalog = release; });
  let catalogRequested = false;
  let catalogDelivered = false;
  await page.route('**/api/v1/catalog/position-templates', async (route) => {
    catalogRequested = true;
    await catalogGate;
    await route.fulfill({ json: { data: POSITION_TEMPLATES_CATALOG } });
    catalogDelivered = true;
  });
  try {
    await page.goto(ROUTES.institutionPositions);
    await expect.poll(() => catalogRequested).toBe(true);
    const filter = page.getByRole('combobox', { name: 'تصفية بحالة التعيين' });
    await filter.selectOption('ACTIVE');
    const row = page.getByRole('table', { name: 'سجل التعيينات' }).getByRole('button');
    await expect(row).toBeVisible();
    await expect(row).toContainText('وكالة');
    expect(catalogDelivered).toBe(false);
    await expect(row).toContainText(titleAr);
    await row.click();
    await expect(page).toHaveURL(new RegExp(`/institution/appointments/${appointment.id}$`));
    await expect(page.getByRole('heading', { name: titleAr })).toBeVisible();
    await expect(page.getByText(person.fullNameAr, { exact: true })).toBeVisible();
    await page.goBack();
    await expect(filter).toHaveValue('ACTIVE');
    await expect(row).toContainText(titleAr);
    await expect(row).toContainText('وكالة');
    expect(catalogDelivered).toBe(false);
  } finally {
    releaseCatalog();
  }
});
