/* r424-F7 VISUAL LOOK — institutional overview (ADMIN role, the
 * /institution workspace root): structure map + quick reads at
 * 1440 + 390. Counterpart: Linear workspace home / Notion workspace
 * page (directory-first hierarchy).
 *
 * Seed note: the workspace gates every module behind an institution
 * context (useInstitutionScope reads auth.store's currentInstitution).
 * The shared e2e fixture seeds a bare session (no selected
 * institution) — CORRECT product behavior, wrong for a look at the
 * workspace itself. This spec therefore re-seeds the session with
 * the institution context (the same MY_INSTITUTION_PROFILE the
 * mock transport serves) before navigating. */
import { test, expect } from './fixtures/e2e';
import { authStorageJson, installStatefulApi, statefulOk } from './fixtures/mock-transport';
import { ADMIN_USER, meProfile } from './fixtures/api-fixtures';
import { MY_INSTITUTION_PROFILE } from './fixtures/institutional-fixtures';

const SHOTS = process.env.R424_SHOTS ?? '/tmp/r424-shots';

test.use({ e2eRole: 'ADMIN' });

test('institution overview look — structure map', async ({ page, context }) => {
  // The shared fixture's seed is one-shot (writes only when the key is
  // absent) and its context fixture already ran it bare — so re-seeding
  // there can never add the institution. Write the selected-institution
  // payload directly (init scripts run in registration order, and this
  // spec's script registers after the fixture's, so it wins).
  const authJson = authStorageJson(ADMIN_USER, 'e2e-token-student', true);
  await context.addInitScript((json) => {
    try { localStorage.setItem('ula-auth', json); } catch { /* storage unavailable */ }
  }, authJson);
  // useMe() syncs /auth/me into the store via applySessionExtras — the
  // shared mock's /auth/me carries no institution fields, which would
  // reset the seeded context to null on first fetch. Answer /auth/me
  // statefully for this page with the institution context included
  // (the same shape institutionContext() in mock-transport builds).
  const { id, name, nameEn, slug } = MY_INSTITUTION_PROFILE.institution;
  await installStatefulApi(page, [{
    method: 'GET',
    pattern: '**/auth/me*',
    fulfill: async ({ route }) => {
      await statefulOk(route, {
        ...meProfile(ADMIN_USER),
        currentInstitution: { id, name, nameEn, slug },
        membershipRole: 'ADMIN',
        memberships: [{ institutionId: id, name, nameEn, slug, role: 'ADMIN', isActive: true }],
      });
    },
  }]);
  await page.goto('/institution', { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(2200);
  await expect(page.getByRole('heading', { name: /المؤسسة|الهيكل|مساحة العمل/ }).first()).toBeVisible({ timeout: 15000 });
  await expect(page.getByText('الهوية القانونية', { exact: false }).first()).toBeVisible({ timeout: 15000 });
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(1800);
  await page.screenshot({ path: `${SHOTS}/institution-1440.png` });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(900);
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.screenshot({ path: `${SHOTS}/institution-390.png` });
  await page.setViewportSize({ width: 390, height: 1540 });
  await page.waitForTimeout(900);
  await page.screenshot({ path: `${SHOTS}/institution-390tall.png` });
});
