import { test, expect } from './fixtures/e2e';
import { STUDENT_DASHBOARD } from './fixtures/api-fixtures';

type KpiSample = { t: number; value: string };
type KpiWindow = Window & { kpiTrace?: KpiSample[] };

const profiles = [
  ['pace', 390, 844, 'light'],
  ['pace', 1280, 800, 'dark'],
  ['reduce', 390, 844, 'light'],
  ['switch', 1280, 800, 'dark'],
] as const;

for (const [mode, width, height, themeSeed] of profiles) {
  test.describe(`student KPI ${mode} ${width}`, () => {
    test.use({
      e2eRole: 'STUDENT',
      viewport: { width, height },
      reducedMotion: mode === 'reduce' ? 'reduce' : 'no-preference',
      themeSeed,
      colorScheme: themeSeed,
    });

    test('settles honestly with limited writes and no reduced-motion replay', async ({ page }) => {
      let release!: () => void;
      const responseHeld = new Promise<void>((resolve) => { release = resolve; });
      await page.route('**/api/v1/me/dashboard', async (route) => {
        await responseHeld;
        await route.fulfill({ json: { data: STUDENT_DASHBOARD } });
      });
      await page.goto('/student/dashboard');
      await expect(page.locator('.has-shell .skeleton').first()).toBeVisible();
      await page.evaluate(() => {
        const ledger: KpiSample[] = [];
        (window as KpiWindow).kpiTrace = ledger;
        const watch = new MutationObserver(() => {
          const label = [...document.querySelectorAll('.sg-kpi-label')]
            .find((node) => node.textContent === 'نقاط الإنجاز');
          const metric = label?.parentElement?.querySelector('.sg-kpi-value');
          const value = metric?.textContent?.trim().replace(/[,\s٬]/g, '');
          if (value !== undefined && value !== ledger.at(-1)?.value) {
            ledger.push({ t: performance.now(), value });
          }
        });
        watch.observe(document.body, { subtree: true, characterData: true, childList: true });
      });
      release();

      if (mode === 'switch') {
        await page.waitForFunction(() => Boolean((window as KpiWindow).kpiTrace?.length));
        await page.emulateMedia({ reducedMotion: 'reduce' });
      }
      const band = page.locator('.sg-kpi').filter({ hasText: 'نقاط الإنجاز' }).first();
      await expect(band).toBeVisible();
      await band.scrollIntoViewIfNeeded();
      await expect(band.locator('.sg-kpi-value')).toHaveText(/1[,٬]?240/);
      if (mode === 'switch') {
        await page.emulateMedia({ reducedMotion: 'no-preference' });
        // Cover the full legacy count window so a restarted count cannot pass.
        await page.waitForTimeout(850);
      }

      const values = await page.evaluate(() => (window as KpiWindow).kpiTrace?.map(({ value }) => value) ?? []);
      expect(values.at(-1)).toBe('1240');
      if (mode === 'pace') {
        expect(values[0]).toBe('0');
        expect(values.length).toBeGreaterThan(2);
        expect(values.length).toBeLessThanOrEqual(16);
      } else if (mode === 'reduce') {
        expect(values).toEqual(['1240']);
      } else {
        expect(values.indexOf('1240')).toBe(values.length - 1);
      }
    });
  });
}

for (const [width, height, themeSeed] of [[390, 844, 'light'], [1280, 800, 'dark']] as const) {
  for (const reducedMotion of ['no-preference', 'reduce'] as const) {
    test.describe(`guest route clipping ${width} ${reducedMotion}`, () => {
      test.use({ e2eRole: 'guest', viewport: { width, height }, reducedMotion, themeSeed, colorScheme: themeSeed });

      test('a warm crossing never clips the destination heading out of the page', async ({ page }) => {
        await page.goto('/');
        const home = page.locator('#tl-hero-title');
        const collegesLink = page.locator('a[href="/colleges"]').filter({ visible: true }).first();
        const heading = page.getByRole('heading', { name: 'كلياتك تُبنى على أُلارا', level: 1 });
        await expect(home).toBeVisible();
        await collegesLink.click();
        await expect(heading).toBeVisible();
        await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
        await page.goBack();
        await expect(home).toBeVisible();

        // Record configured animations as each actual wrapper mounts or
        // changes class. Reading only after the crossing can miss the
        // transient main class, even though it painted the first frame.
        const entrances = await page.evaluateHandle(() => {
          const recorded = new Map<string, Set<string>>();
          const inspect = () => {
            if (location.pathname !== '/colleges') return;
            const main = document.querySelector('#main.p369-main');
            const guest = main?.querySelector(':scope > .content-inner > .guest-reveal');
            if (!main || !guest) return;
            for (const [owner, node] of [['main', main], ['guest', guest]] as const) {
              const animations = recorded.get(owner) ?? new Set<string>();
              for (const name of getComputedStyle(node).animationName.split(',')) {
                if (name.trim() !== 'none') animations.add(name.trim());
              }
              recorded.set(owner, animations);
            }
          };
          const observer = new MutationObserver(inspect);
          observer.observe(document.body, {
            subtree: true, childList: true, attributes: true, attributeFilter: ['class'],
          });
          return {
            read: () => Object.fromEntries([...recorded].map(([owner, names]) => [owner, [...names]])),
            stop: () => observer.disconnect(),
          };
        });

        // Warm the route chunk on the first crossing, then sample the
        // actual sweep at its first frame, not at an arbitrary wall time.
        await collegesLink.click();
        await expect(page).toHaveURL(/\/colleges$/);
        await expect(heading).toBeVisible();
        // The real landing link may sit below the fold. Let the existing
        // PUSH scroll reset complete before doing viewport hit tests.
        await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
        const sample = (stage: 'start' | 'end') => heading.evaluate((element, stage) => {
          const inner = element.closest('.guest-reveal-inner');
          if (!inner) throw new Error('Guest reveal wrapper is missing');
          const sweep = inner.getAnimations().find((animation) => (
            animation instanceof CSSAnimation && animation.animationName === 'guest-reveal-sweep'
          ));
          if (sweep && stage === 'start') {
            sweep.pause();
            sweep.currentTime = 0;
          } else {
            sweep?.finish();
          }
          const rect = element.getBoundingClientRect();
          const hit = document.elementFromPoint(rect.left + rect.width / 2, rect.top + rect.height / 2);
          return {
            active: document.activeElement?.tagName,
            clip: getComputedStyle(inner).clipPath,
            headingHit: Boolean(hit && element.contains(hit)),
            scroll: window.scrollY,
            sweep: Boolean(sweep),
          };
        }, stage);
        const first = await sample('start');
        const last = await sample('end');
        expect(first.headingHit).toBe(true);
        expect(last.headingHit).toBe(true);
        expect(first.active).toBe(last.active);
        expect(last.scroll).toBe(0);
        if (reducedMotion === 'reduce') {
          expect(first).toMatchObject({ sweep: false, clip: 'none' });
        } else {
          expect(first.sweep).toBe(true);
          expect(last.clip).not.toBe(first.clip);
        }
        await test.step('the sweep has no competing ancestor entrances', async () => {
          const recorded = await entrances.evaluate((ledger) => {
            ledger.stop();
            return ledger.read();
          });
          expect(recorded).toEqual({ main: [], guest: [] });
          await entrances.dispose();
        });
        await page.goBack();
        await expect(home).toBeVisible();
        await page.goForward();
        await expect(heading).toBeVisible();
      });
    });
  }
}
