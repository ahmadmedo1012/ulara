import { test, expect, STUDENT_USER } from './fixtures/e2e';
import { seedSession } from './fixtures/mock-transport';

// Frame the cold re-entry separately from credential sign-in. CI uses
// the hermetic transport; deploy-smoke still owns real-form sign-ins.
test('restores a verified contextless session through the chooser before resuming its protected route', async ({ page }) => {
  const first = { institutionId: 'fixture-1', name: 'جامعة الاختبار الأولى', slug: 'first', role: 'STUDENT', isActive: true };
  const second = { institutionId: 'fixture-2', name: 'جامعة الاختبار الثانية', slug: 'second', role: 'STUDENT', isActive: true };
  const unscoped = { ...STUDENT_USER, memberships: [first, second], currentInstitution: null, membershipRole: null };
  const scoped = { ...unscoped, currentInstitution: { id: first.institutionId, name: first.name, slug: first.slug }, membershipRole: 'STUDENT' };
  await seedSession(page, STUDENT_USER, { selectedInstitution: true, theme: 'light' });

  let allowRefresh!: () => void;
  const refreshGate = new Promise<void>(resolve => { allowRefresh = resolve; });
  let refreshes = 0;
  let confirmed = false;
  const prematureReads: string[] = [];
  page.on('request', request => {
    const path = new URL(request.url()).pathname;
    if (!confirmed && /^\/api\/v1\/(?:me\/|enrollments\/|calendar(?:\/|$)|notifications(?:\/|$))/.test(path)) prematureReads.push(path);
  });
  await page.route('**/api/v1/auth/refresh', async route => {
    refreshes += 1;
    await refreshGate;
    await route.fulfill({ json: { data: { user: unscoped, accessToken: 'confirmed-contextless' } } });
  });
  await page.route('**/api/v1/auth/me', route => route.fulfill({ json: { data: confirmed ? scoped : unscoped } }));
  await page.route('**/api/v1/auth/select-institution', async route => {
    expect(route.request().postDataJSON()).toEqual({ institutionId: first.institutionId });
    confirmed = true;
    await route.fulfill({ json: { data: { user: scoped, accessToken: 'confirmed-scoped' } } });
  });

  try {
    await page.goto('/student/calendar', { waitUntil: 'domcontentloaded' });
    await expect.poll(() => refreshes).toBe(1);
    await expect(page.locator('.has-shell')).toHaveCount(0);
    expect(prematureReads).toEqual([]);
  } finally {
    allowRefresh();
  }
  await expect(page).toHaveURL(/\/auth$/);
  await expect(page.getByRole('heading', { name: 'اختر مؤسستك' })).toBeFocused();
  await expect(page.locator('#auth-password')).toHaveCount(0);
  await expect(page.locator('.has-shell')).toHaveCount(0);
  expect(prematureReads).toEqual([]);
  await page.getByRole('button', { name: /جامعة الاختبار الأولى/ }).click();
  await expect(page).toHaveURL(/\/student\/calendar$/);
  await expect(page.locator('.has-shell')).toBeVisible();
  expect(prematureReads).toEqual([]);
  expect(refreshes).toBe(1);
});

for (const reason of ['loses its valid session', 'has no active memberships']) {
  test(`returns to sign-in if an open chooser ${reason}`, async ({ page }) => {
    const memberships = ['first', 'second'].map(slug => ({
      institutionId: slug, name: slug, slug, role: 'STUDENT', isActive: true,
    }));
    let refreshes = 0;
    let selections = 0;
    await seedSession(page, STUDENT_USER, { selectedInstitution: true });
    await page.route('**/api/v1/auth/refresh', async route => {
      refreshes += 1;
      if (refreshes === 1) {
        await route.fulfill({ json: { data: {
          user: { ...STUDENT_USER, memberships, currentInstitution: null }, accessToken: 'confirmed-contextless',
        } } });
        return;
      }
      if (reason === 'has no active memberships') {
        await route.fulfill({ json: { data: {
          user: { ...STUDENT_USER, memberships: [], currentInstitution: null }, accessToken: 'confirmed-no-memberships',
        } } });
        return;
      }
      await route.fulfill({ status: 401, json: { error: { code: 'UNAUTHENTICATED' } } });
    });
    await page.route('**/api/v1/auth/select-institution', async route => {
      selections += 1;
      await route.fulfill({ status: 401, json: { error: { code: 'TOKEN_EXPIRED' } } });
    });
    await page.goto('/student/calendar');
    const chooser = page.getByRole('group', { name: 'اختيار المؤسسة' });
    await expect(chooser).toBeVisible();
    await chooser.getByRole('button', { name: /first/ }).click();
    await expect(page.locator('#auth-password')).toBeVisible();
    await expect(chooser).toHaveCount(0);
    await expect(page.locator('.has-shell')).toHaveCount(0);
    expect(refreshes).toBe(2);
    expect(selections).toBe(1);
  });
}
