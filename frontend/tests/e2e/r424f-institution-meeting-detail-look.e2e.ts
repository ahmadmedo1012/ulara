/* r424-F7 VISUAL LOOK — institution meeting detail (ADMIN role with the
 * selected-institution session, /institution/councils/council_1/meetings/meeting_1): record
 * frame at 1440 + 390. Counterpart: Linear workspace list / Notion
 * directory (single amber mark, ticket register). Waits out the
 * page-enter settle before framing (the campus-map lesson).
 *
 * Seed note: the workspace gates every module behind an institution
 * context — this spec carries the selected-institution seed +
 * stateful /auth/me context (the institution-overview lesson). */
import { test, expect } from './fixtures/e2e';
import { authStorageJson, installStatefulApi, statefulOk } from './fixtures/mock-transport';
import { ADMIN_USER, meProfile } from './fixtures/api-fixtures';
import { MY_INSTITUTION_PROFILE } from './fixtures/institutional-fixtures';

const SHOTS = process.env.R424_SHOTS ?? '/tmp/r424-shots';

test.use({ e2eRole: 'ADMIN' });

test('inst meeting detail look — record frame', async ({ page, context }) => {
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
  await page.goto('/institution/councils/council_1/meetings/meeting_1', { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(2200);
  await expect(page.getByRole('heading').first()).toBeVisible({ timeout: 15000 });
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(1600);
  await page.screenshot({ path: `${SHOTS}/inst-meeting-detail-1440.png` });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(1600);
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.screenshot({ path: `${SHOTS}/inst-meeting-detail-390.png` });
  await page.setViewportSize({ width: 390, height: 1540 });
  await page.waitForTimeout(1200);
  await page.screenshot({ path: `${SHOTS}/inst-meeting-detail-390tall.png` });
});
