/* r424-F7 VISUAL LOOK — institutional organization (ADMIN role with
 * the selected-institution session, /institution/organization): tree
 * frame at 1440 + 390. Counterpart: Linear workspace tree / Notion
 * page tree (single amber mark, hairline rows). Waits out the
 * page-enter settle before framing (the campus-map lesson).
 *
 * Seed note: the workspace gates every module behind an institution
 * context. The shared e2e fixture seeds a bare session and its
 * /auth/me mock carries no institution fields, so useMe()'s
 * applySessionExtras resets the context to null (the
 * institution-overview look's lesson). This spec re-seeds the
 * selected-institution session and answers /auth/me statefully with
 * the context included. */
import { test, expect } from './fixtures/e2e';
import { authStorageJson, installStatefulApi, statefulOk } from './fixtures/mock-transport';
import { ADMIN_USER, meProfile } from './fixtures/api-fixtures';
import { MY_INSTITUTION_PROFILE } from './fixtures/institutional-fixtures';

const SHOTS = process.env.R424_SHOTS ?? '/tmp/r424-shots';

test.use({ e2eRole: 'ADMIN' });

test('institution organization look — tree frame', async ({ page, context }) => {
  const authJson = authStorageJson(ADMIN_USER, 'e2e-token-student', true);
  await context.addInitScript((json) => {
    try { localStorage.setItem('ula-auth', json); } catch { /* storage unavailable */ }
  }, authJson);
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
  await page.goto('/institution/organization', { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(2200);
  await expect(page.getByRole('heading').first()).toBeVisible({ timeout: 15000 });
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(1600);
  await page.screenshot({ path: `${SHOTS}/inst-org-1440.png` });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(1600);
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.screenshot({ path: `${SHOTS}/inst-org-390.png` });
  await page.setViewportSize({ width: 390, height: 1540 });
  await page.waitForTimeout(1200);
  await page.screenshot({ path: `${SHOTS}/inst-org-390tall.png` });
});
