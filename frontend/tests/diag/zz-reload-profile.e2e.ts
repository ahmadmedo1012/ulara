// Temporary diagnostic (not for merge). Measures the sign-in -> reload -> dashboard
// journey and CPU-profiles the reload. Fixture data only. Never asserts the product.
import type { Page, CDPSession } from '@playwright/test';
import { test, expect } from './fixtures/e2e';
import { FIXED_NOW_ISO, STUDENT_USER, VALID_LOGIN, meProfile } from './fixtures/api-fixtures';
import { installStatefulApi, statefulOk } from './fixtures/mock-transport';

const LABEL = process.env.DIAG_LABEL ?? 'local';
const note = (msg: string) => console.log(`::notice title=diag ${LABEL}::${msg.replace(/\r?\n/g, ' | ').slice(0, 3500)}`);

type Profile = {
  nodes: { id: number; callFrame: { functionName: string; url: string; lineNumber: number; columnNumber: number } }[];
  samples?: number[];
  timeDeltas?: number[];
};

function top(profile: Profile): string {
  const self = new Map<number, number>();
  profile.samples?.forEach((id, i) => self.set(id, (self.get(id) ?? 0) + (profile.timeDeltas?.[i] ?? 0)));
  const byFrame = new Map<string, number>();
  for (const n of profile.nodes) {
    const f = n.callFrame;
    let path = f.url;
    try { path = new URL(f.url).pathname; } catch { /* native frame */ }
    const key = `${f.functionName || '(anon)'} ${path.slice(-70)}:${f.lineNumber + 1}:${f.columnNumber + 1}`;
    byFrame.set(key, (byFrame.get(key) ?? 0) + (self.get(n.id) ?? 0));
  }
  return [...byFrame].sort((a, b) => b[1] - a[1]).slice(0, 15)
    .map(([k, us]) => `${Math.round(us / 1000)}ms ${k}`).join(' ;; ');
}

async function journey(page: Page, name: string) {
  const state: { completedAt: string | null } = { completedAt: null };
  await page.goto('/auth');
  await page.locator('#auth-email').fill(VALID_LOGIN.email);
  await page.locator('#auth-password').fill(VALID_LOGIN.password);
  await installStatefulApi(page, [
    { method: 'GET', pattern: '**/api/v1/auth/me', fulfill: ({ route }) => statefulOk(route, {
      ...meProfile(STUDENT_USER), onboardingCompletedAt: state.completedAt,
    }) },
    { method: 'POST', pattern: '**/api/v1/me/onboarding/complete', fulfill: ({ route }) => {
      state.completedAt = FIXED_NOW_ISO;
      return statefulOk(route, { onboardingCompletedAt: state.completedAt });
    } },
  ]);
  await page.getByRole('button', { name: 'تسجيل الدخول', exact: true }).click();
  await expect(page).toHaveURL(/\/student\/dashboard$/);
  const dialog = page.getByRole('dialog').filter({ has: page.locator('.onboarding-flow') });
  await expect(dialog).toBeVisible({ timeout: 60_000 });
  await dialog.getByRole('button', { name: 'تخطّي', exact: true }).click();
  await expect(dialog).toHaveCount(0, { timeout: 60_000 });

  await page.addInitScript(() => {
    const w = window as unknown as { __long: string[] };
    w.__long = [];
    try {
      new PerformanceObserver((l) => l.getEntries().forEach((e) =>
        w.__long.push(`${Math.round(e.startTime)}+${Math.round(e.duration)}`))).observe({ type: 'longtask', buffered: true });
    } catch { /* unsupported */ }
  });
  const cdp: CDPSession = await page.context().newCDPSession(page);
  await cdp.send('Profiler.enable');
  await cdp.send('Profiler.setSamplingInterval', { interval: 2000 });
  await cdp.send('Profiler.start');
  const t0 = Date.now();
  await page.reload({ timeout: 90_000 });
  const reloadMs = Date.now() - t0;
  const heading = page.getByRole('heading', { name: 'لوحة التحكم', exact: true });
  const seen = await heading.waitFor({ state: 'visible', timeout: 90_000 }).then(() => true, () => false);
  note(`${name}: reloadMs=${reloadMs} headingVisible=${seen} headingMs=${Date.now() - t0}`);
  const limit = <T>(p: Promise<T>) => Promise.race([p, new Promise<null>((r) => setTimeout(() => r(null), 60_000))]);
  const long = await limit(page.evaluate(() => (window as unknown as { __long?: string[] }).__long ?? []));
  note(`${name}: longtasks(start+ms)=${long ? long.slice(0, 40).join(' ') : 'unreadable'}`);
  const stopped = await limit(cdp.send('Profiler.stop'));
  note(`${name}: top self time: ${stopped ? top(stopped.profile as Profile) : 'unreadable'}`);
}

test.describe.configure({ mode: 'default' });
for (const motion of ['no-preference', 'reduce'] as const) {
  test.describe(motion, () => {
    test.use({ reducedMotion: motion });
    test(`sign-in then reload (${motion}, frozen Date)`, async ({ page }) => {
      test.setTimeout(420_000);
      await journey(page, `${motion}/frozen-date`);
    });
    test(`sign-in then reload (${motion}, real Date)`, async ({ context }) => {
      test.setTimeout(420_000);
      await journey(await context.newPage(), `${motion}/real-date`);
    });
  });
}
