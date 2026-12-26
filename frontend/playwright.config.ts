import { defineConfig, devices } from '@playwright/test';

/**
 * Playwright config — two live projects (r164-k):
 *
 *   1. `e2e`   — the hermetic browser journey suite (tests/e2e/*.e2e.ts,
 *               npm run test:e2e). Every /api/ call is fulfilled
 *               by the fixture transport (tests/e2e/fixtures/
 *               mock-transport.ts), so the suite runs against the real
 *               Vite-served SPA without a backend/database. Spec files
 *               use the `.e2e.ts` suffix — deliberately NOT `.spec.ts`:
 *               vitest collects every tests/…*.{test,spec}.{ts,tsx} file and
 *               importing @playwright/test outside the Playwright
 *               runner throws (same reason tests/audit is excluded
 *               there).
 *
 *   2. `audit` — the surface-inventory producer (specs/012 T142 /
 *               WS-F6, npm run test:audit). Unchanged: skips unless
 *               AUDIT_BASELINE=1. With AUDIT_API_MOCK=1 it can also
 *               run DB-less (the e2e transport serves the pages) — see
 *               that spec's header.
 *
 * The 4-project a11y matrix that was once scaffolded here never
 * shipped and was removed (15-k P2-5) — do not re-add projects
 * without landing their specs.
 *
 * r319-c2-g3 adds TWO iPhone-13 projects (§C6 iOS verification / §H-3
 * "WebKit-iPhone run included"), both additive — every pre-existing
 * project above is byte-identical:
 *
 *   3. `webkit-iphone`   — REAL WebKit at 390 (iPhone 13 descriptor,
 *                          Safari UA). This sandbox cannot launch
 *                          Playwright WebKit (missing libgtk/libgraphene/
 *                          gstreamer, no root to install), so the specs
 *                          skip cleanly here and GitHub CI runs them for
 *                          real (job `ios-webkit`: `npx playwright
 *                          install webkit --with-deps`). See
 *                          docs/redesign/r319/ios-verification.md.
 *
 *   4. `chromium-iphone` — the same specs on Chromium with the SAME
 *                          iPhone-13 device context: the local-truth
 *                          layer (and a CI-side bonus — it also rides
 *                          `npm run test:e2e`, which collects it under
 *                          tests/e2e).
 *
 * Both match ONLY `*.ios.e2e.ts` files. The specs drive the light/dark
 * theme matrix themselves (contexts seeded per theme), so the project
 * `use` stays at the light default; they self-skip on any non-iphone
 * project (the `e2e` project's `/\.e2e\.ts$/` pattern also matches
 * `*.ios.e2e.ts` — the guard keeps that run a no-op instead of a
 * duplicate).
 */

/**
 * r397 A-1 — software-GL harness ("WebGL2 without a GPU").
 *
 * The T2 ink engines need a REAL WebGL2 context. Headless Chromium on a
 * GPU-less host refuses one unless ANGLE/SwiftShader is asked for explicitly
 * (Chrome ≥ 137 gates SwiftShader WebGL behind --enable-unsafe-swiftshader),
 * so the hermetic journey suite pins the documented software path:
 *
 *   --use-gl=angle --use-angle=swiftshader --enable-unsafe-swiftshader
 *   --ignore-gpu-blocklist --enable-webgl (+ --disable-gpu-sandbox)
 *
 * This is a HARNESS change, not a weaker assertion: r397-t2-chapters.e2e.ts
 * asserts a real, live WebGL2 context (no 2d fallback) and a software
 * renderer, and runs identically on a GPU workstation and in CI. Scoped to
 * the `e2e` project only — the `pixel` project keeps its pinned CI renderer
 * (baseline bytes must not move) and the live-stack projects keep theirs.
 * SwiftShader frame TIMES are not representative of visitor hardware; the
 * T2 budgets assert CPU-side proxies only (engine/perf.ts states the limits).
 */
const SOFTWARE_GL_ARGS = [
  '--use-gl=angle',
  '--use-angle=swiftshader',
  '--enable-unsafe-swiftshader',
  '--ignore-gpu-blocklist',
  '--enable-webgl',
  '--disable-gpu-sandbox',
];

const E2E_LAUNCH_OPTIONS = {
  ...(process.env.ULARA_E2E_EXECUTABLE
    ? { executablePath: process.env.ULARA_E2E_EXECUTABLE }
    : {}),
  args: SOFTWARE_GL_ARGS,
};

export default defineConfig({
  // 45s → 90s (lead, LEDGER 2026-12-07): the first navigation of each
  // page pays the Vite dev-server cold transform of that route's chunk;
  // the assertions themselves settle in low seconds. Under CI's
  // parallel shards (3 e2e jobs + gates on a 2-core runner) several
  // full-pass-locally specs timed out mid-setup (browser.newContext:
  // Test ended at 45s) — the P5 serial run measured 228/0 failed over
  // 270 runs. This is harness plumbing, not an assertion: the timeout
  // absorbs runner load, never a failing expectation.
  timeout: 90_000,
  // Web-first expect budget 5s → 15s (r416, same ledger note as the
  // test timeout above): the first navigation pays the Vite dev-server
  // cold transform of that route's lazy chunk, and under shard load
  // (2-core CI runner, 2 workers + the dev server sharing it) the
  // page's first heading/title routinely lands after the 5s default —
  // measured locally on a cold .vite cache with default parallelism:
  // 7 r305-shell-ds tests failed at their FIRST h1 assertion
  // (element-not-found while the shell already rendered and the chunk
  // was still transforming), then passed isolated (390px drawer 5.5s,
  // keyboard 9.4s total) and passed 31/31 cold at --workers=2.
  // PR #132 CI shard 1/3 hit the same wall in the collapse test
  // (its only toBeVisible is the first h1). The predicate is
  // unchanged — the element must still appear with the exact text /
  // visibility asserted; only the wait for the cold transform is
  // budgeted, mirroring the ±60px poll windows the r305 spec itself
  // pins for scroll restoration under load.
  expect: { timeout: 15_000 },
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  // retries 1 → 2 in CI (same ledger note): the measured flake census
  // is exactly one environmental test (r397-t2 freeze hash,
  // SwiftShader) + the /404 CLS timing seat; two retries absorb those
  // under shard load without touching any assertion.
  retries: process.env.CI ? 2 : 0,
  workers: process.env.CI ? 2 : undefined,
  reporter: process.env.CI ? [['github'], ['list']] : [['list']],
  use: {
    baseURL: process.env.ULARA_E2E_BASE_URL ?? 'http://localhost:5173',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    video: 'retain-on-failure',
    // c4-E: sandbox worktrees run against a PRE-INSTALLED Chrome-for-
    // Testing build (Chromium 143 — the exact major @playwright/test
    // 1.60 ships) instead of `playwright install` (forbidden here —
    // CI installs its own browsers via `npx playwright install
    // chromium --with-deps` and never sets this variable, so the
    // default path stays the bundled revision in both worlds).
    launchOptions: process.env.ULARA_E2E_EXECUTABLE
      ? { executablePath: process.env.ULARA_E2E_EXECUTABLE }
      : {},
  },
  projects: [
    {
      // r164-k — hermetic journey specs. The shared fixtures
      // (tests/e2e/fixtures/e2e.ts) build a fresh RTL context per
      // test, seed the auth store, install the mock transport and
      // freeze the clock; each spec asserts real rendered Arabic
      // content, never just HTTP status.
      name: 'e2e',
      testDir: './tests/e2e',
      testMatch: /\.e2e\.ts$/,
      // CI's dev-server shards set this: the tour spec runs in its own job
      // (ci.yml e2e-tour-production: production build, trace off, because
      // trace recording stalled its mid-test reload). Unset (local) keeps it here.
      testIgnore: process.env.ULARA_E2E_SPLIT_TOUR ? /onboarding-first-entry\.e2e\.ts$/ : [],
      use: {
        ...devices['Desktop Chrome'],
        viewport: { width: 1280, height: 800 },
        colorScheme: 'dark',
        locale: 'ar',
        // r397 A-1 — the software-GL harness above (overrides the top-level
        // launchOptions key for this project only, keeping the executable
        // override AND the SwiftShader args together).
        launchOptions: E2E_LAUNCH_OPTIONS,
      },
    },
    {
      // r380 — pixel baselines (12 pages x 390/1280 x light/dark). Own
      // snapshot dir; baselines are produced ONLY by the pixel-baseline
      // workflow on the pinned CI renderer. Reach it via: npm run test:pixel
      name: 'pixel',
      testDir: './tests/pixel',
      testMatch: /\.pixel\.ts$/,
      snapshotPathTemplate: '{testDir}/__baselines__/{arg}{ext}',
      retries: 0,
      /* r416: stills are captured on the design's reduced-motion twin —
         the one state where no late-starting loop can paint a different
         phase on the generate vs check pass (see the spec header). */
      use: {
        ...devices['Desktop Chrome'],
        locale: 'ar',
        reducedMotion: 'reduce',
        /* r416: text antialiasing must not depend on the runner's
           compositing path. The same glyphs rasterised with LCD subpixel
           AA in one pass and greyscale AA in the next produced the
           rotating 2k–40k text-only diffs. Pin greyscale, no hinting and
           no subpixel positioning: one raster, every run. */
        launchOptions: {
          args: ['--disable-lcd-text', '--font-render-hinting=none', '--disable-font-subpixel-positioning'],
        },
      },
    },
    {
      // WS-F6 — surface-inventory producer (audit-script.md). Own testDir
      // so Playwright never picks up the vitest suites under
      // tests/unit|gallery|motion. The spec itself skips unless
      // AUDIT_BASELINE=1 — it needs the app + a seeded DB (see its file
      // header for the local run recipe). Reach it via: npm run test:audit
      name: 'audit',
      testDir: './tests/audit',
      testMatch: /surface-inventory\.spec\.ts/,
      use: {
        ...devices['Desktop Chrome'],
        colorScheme: 'light',
        locale: 'ar',
      },
    },
    {
      // r305 — the auth/public/shared-surfaces + independent-QA area
      // (redesign/r305-reference-auth-public-qa). Isolated testDir so the
      // existing e2e/audit projects and the vitest suites are untouched;
      // specs self-configure viewport/theme/emulation per test, so the
      // project ships no opinionated device bundle. `.e2e.ts` suffix for
      // the same vitest-exclusion reason as the `e2e` project above.
      // Reach it via: npm run test:r305
      name: 'r305',
      testDir: './tests/r305',
      testMatch: /\.e2e\.ts$/,
      use: {
        ...devices['Desktop Chrome'],
        colorScheme: 'light',
        locale: 'ar',
      },
    },
    {
      // r319-c2-g3 — REAL WebKit at 390 (§C6 iOS verification, §H-3
      // "WebKit-iPhone run included"). The iPhone 13 descriptor (390×844
      // screen / 390×664 viewport, touch, isMobile, Safari UA) carries
      // `defaultBrowserType: 'webkit'` in playwright-core, but
      // `browserName` is pinned explicitly so the engine can never drift
      // with a descriptor refresh. Runs in GitHub CI (job `ios-webkit` —
      // ubuntu runners CAN `playwright install webkit --with-deps`); in
      // the dev sandbox the specs skip cleanly when WebKit cannot launch
      // (ULARA_IOS_SKIP_UNSUPPORTED=1 or a failed launch — see
      // r319-ios-contracts.ios.e2e.ts). Specs: tests/e2e/*.ios.e2e.ts.
      name: 'webkit-iphone',
      testDir: './tests/e2e',
      testMatch: /\.ios\.e2e\.ts$/,
      use: {
        ...devices['iPhone 13'],
        browserName: 'webkit',
        locale: 'ar',
        colorScheme: 'light',
      },
    },
    {
      // r319-c2-g3 — Chromium with the SAME iPhone-13 device context:
      // the local-truth layer for every contract the two engines share
      // (tap sticky-hover, contrast, geometry, stylesheet scans) while
      // real WebKit runs in CI. Local recipe:
      //   cd frontend && ULARA_IOS_SKIP_UNSUPPORTED=1 \
      //     ULARA_E2E_BASE_URL=http://localhost:<port> \
      //     npx playwright test --project=chromium-iphone
      name: 'chromium-iphone',
      testDir: './tests/e2e',
      testMatch: /\.ios\.e2e\.ts$/,
      use: {
        ...devices['iPhone 13'],
        browserName: 'chromium',
        locale: 'ar',
        colorScheme: 'light',
      },
    },
    {
      // r325 P4(a) — the REAL-STACK flow walks (tests/r325/flows/*.spec.ts,
      // the FLOWS.md rehearsal). Unlike the hermetic `e2e` project these
      // specs ride the LIVE local stack (backend :4000 + seeded Postgres)
      // through the real-API storage states (tests/r325/flows/fixtures/
      // live.ts — the auth-storage.ts grammar with a shared session
      // cache). Reach it via:
      //   cd frontend && ULARA_E2E_BASE_URL=http://localhost:5173 \
      //     ULARA_E2E_EXECUTABLE=<chromium> npx playwright test --project=flows
      // The specs never start their own server — ULARA_E2E_BASE_URL
      // (or an already-running :5173 with reuseExistingServer) is expected.
      name: 'flows',
      testDir: './tests/r325/flows',
      testMatch: /flow-.*\.spec\.ts/,
      use: {
        ...devices['Desktop Chrome'],
        viewport: { width: 1280, height: 800 },
        colorScheme: 'light',
        locale: 'ar',
      },
    },
    {
      // Y6 (R325) — the consent/toast/FAB BOTTOM-STACK overlap probe
      // (tests/r325/bottom-stack.spec.ts). Own testDir so the e2e/audit/
      // r305 projects and vitest stay untouched; the spec self-scales
      // its viewports (320/390/1440/1920) and drives both themes itself.
      // The .spec.ts spelling is the task-pinned name — vitest excludes
      // tests/r325/** for the same reason it excludes tests/audit/**.
      name: 'r325',
      testDir: './tests/r325',
      testMatch: /bottom-stack\.spec\.ts/,
      use: {
        ...devices['Desktop Chrome'],
        colorScheme: 'light',
        locale: 'ar',
      },
    },
    {
      // r415 — DeepAI web-experience overhaul (lead + subagents A/B):
      // visual baselines, UX/keyboard sweeps and shared regression specs
      // under tests/quality/**. Hermetic — reuses the e2e mock-transport
      // fixtures (tests/e2e/fixtures/e2e.ts) so no backend or database is
      // needed; specs self-scale viewports/themes like the r325 probe.
      // The `.quality.ts` suffix keeps vitest from collecting browser-only
      // specs (same convention as `.e2e.ts`). Reach it via:
      //   npx playwright test tests/quality --project=quality
      name: 'quality',
      testDir: './tests/quality',
      testMatch: /\.quality\.ts$/,
      use: {
        ...devices['Desktop Chrome'],
        colorScheme: 'light',
        locale: 'ar',
      },
    },
  ],
  webServer: process.env.ULARA_E2E_BASE_URL
    ? undefined
    : {
        command: 'npm run dev',
        url: 'http://localhost:5173',
        reuseExistingServer: !process.env.CI,
        timeout: 120_000,
      },
});
