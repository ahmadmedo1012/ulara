/**
 * pages.pixel.ts — pixel baselines for 12 pages x {390,768,1024} x {light,dark}
 * (r380). Hermetic: the shared e2e fixtures serve every /api call, the
 * clock is frozen, animations are disabled. Baselines live in
 * tests/pixel/__baselines__ and are generated ONLY on the pinned CI
 * renderer (workflow pixel-baseline.yml, ubuntu-22.04 + the lockfile's
 * Playwright). Never regenerate them on another OS.
 *
 * r416: the project emulates `prefers-reduced-motion: reduce`. Every
 * motion in the design has a documented resting twin, and only the RM
 * path guarantees that no late-starting loop (the LIFE gate flips on at
 * 60% visibility) can paint a different phase between the generate and
 * the check pass — the measured 40k-pixel landing delta. Motion itself
 * is covered by the motion strips, not by these stills.
 */
import { test, expect } from '../e2e/fixtures/e2e';

type Role = 'guest' | 'STUDENT' | 'TEACHER' | 'ADMIN' | 'QUALITY' | 'OWNER';

const PAGES: Array<{ name: string; role: Role; path: string }> = [
  { name: 'landing', role: 'guest', path: '/' },
  { name: 'login', role: 'guest', path: '/login' },
  { name: 'student-dashboard', role: 'STUDENT', path: '/student/dashboard' },
  { name: 'student-courses', role: 'STUDENT', path: '/student/courses' },
  { name: 'student-online-exams', role: 'STUDENT', path: '/student/online-exams' },
  { name: 'student-library', role: 'STUDENT', path: '/student/library' },
  { name: 'teacher-dashboard', role: 'TEACHER', path: '/teacher/dashboard' },
  { name: 'admin-dashboard', role: 'ADMIN', path: '/admin/dashboard' },
  { name: 'quality-dashboard', role: 'QUALITY', path: '/quality/dashboard' },
  { name: 'owner-dashboard', role: 'OWNER', path: '/owner/dashboard' },
  { name: 'owner-users', role: 'OWNER', path: '/owner/users' },
  { name: 'owner-activity', role: 'OWNER', path: '/owner/activity' },
];
const WIDTHS = [390, 768, 1024] as const;
const THEMES = ['light', 'dark'] as const;

for (const theme of THEMES) {
  for (const width of WIDTHS) {
    for (const p of PAGES) {
      test.describe(`${p.name} · ${width} · ${theme}`, () => {
        test.use({
          e2eRole: p.role,
          themeSeed: theme,
          colorScheme: theme,
          viewport: { width, height: width === 390 ? 844 : 800 },
        });
        test('pixel', async ({ page }) => {
          const failedApiReads = new Set<string>();
          page.on('response', (response) => {
            const path = new URL(response.url()).pathname;
            if (path.startsWith('/api/v1/') && response.status() >= 500) {
              failedApiReads.add(`${response.request().method()} ${path} (${response.status()})`);
            }
          });
          /* r416 determinism (first paint): font-display:optional picks
             the webfont only when it lands inside the ~100ms block
             period, so the same page can paint either face. Preload the
             faces the pages use so the document's first layout has them
             in hand; the warm-up + reload below then always paints the
             real face. */
          const FONT_PRELOADS = [
            '/fonts/jomhuria-arabic-400-normal.woff2',
            '/fonts/jomhuria-latin-400-normal.woff2',
            '/fonts/reem-kufi-arabic-600-normal.woff2',
            '/fonts/reem-kufi-arabic-700-normal.woff2',
            '/fonts/ibm-plex-sans-arabic-arabic-400-normal.woff2',
            '/fonts/ibm-plex-sans-arabic-arabic-600-normal.woff2',
            '/fonts/geist-mono-400-normal-latin.woff2',
          ];
          await page.route('**/*', async (route, request) => {
            const type = request.resourceType();
            /* stills must show ONE face: font-display:optional lets the
               same page paint webfont or fallback depending on arrival
               timing (the 36k-pixel landing text delta). For the capture
               only, promote every face to `block`: text waits for the
               (already preloaded) font instead of racing its deadline.
               r435 — the promotion previously reached only `stylesheet`
               responses, but under the Vite dev server a CSS file
               imported from TS ships as a JS MODULE (text/javascript
               with the sheet embedded in a string), so fonts.css's
               @font-face rules kept their `optional` and the race
               survived: the login cell painted Jomhuria on one pass and
               the fallback on the next (961px, pinned-renderer
               determinism check 1, run 49622958477). Rewrite EVERY
               .css URL whatever envelope it rides in, keeping the
               response's own content-type so JS modules still execute. */
            if (type === 'stylesheet' || (type !== 'document' && /\.css($|\?)/.test(request.url()))) {
              const response = await route.fetch();
              const raw = await response.text();
              const body = raw.replace(/font-display:\s*optional/g, 'font-display: block');
              /* text() is already decoded: drop the original encoding /
                 length or the browser truncates the rewritten sheet.
                 The stylesheet branch forces text/css; a .css JS module
                 keeps its own text/javascript so Vite's style injector
                 still runs. */
              const headers: Record<string, string> = { ...response.headers() };
              if (type === 'stylesheet') headers['content-type'] = 'text/css; charset=utf-8';
              delete headers['content-encoding'];
              delete headers['content-length'];
              return route.fulfill({ status: response.status(), headers, body });
            }
            // Continue the handler chain for the context's fixture transport.
            // route.continue() bypasses it and sends mocked app API calls
            // to the backend-free preview, painting dashboard error states.
            if (type !== 'document') return route.fallback();
            const response = await route.fetch();
            let body = await response.text();
            if (body.includes('</head>') && !body.includes('rel="preload" as="font"')) {
              const links = FONT_PRELOADS.map(
                (href) => `<link rel="preload" as="font" type="font/woff2" href="${href}" crossorigin>`,
              ).join('');
              /* r416 determinism (scrollbar gutter): a page that overflows
                 by one pixel in one pass and not in the next lays out 15px
                 narrower — the whole text column (and the balanced hero
                 headline) then differs. Reserve the gutter always. */
              const gutter = '<style>html{overflow-y:scroll!important;scrollbar-gutter:stable!important}</style>';
              body = body.replace('</head>', `${links}${gutter}</head>`);
            }
            await route.fulfill({ response, body });
          });
          await page.goto(p.path);
          await page.waitForLoadState('networkidle');
          await page.evaluate(() => document.fonts.ready);
          /* r416 determinism (fonts): the display faces are declared
             font-display: optional, so a face that misses the block
             period paints the fallback for the WHOLE page view — and
             whether it misses depends on network timing. That is the
             measured 2.6k-pixel login delta: the same page, once with
             Jomhuria and once with the fallback. Warm EVERY declared
             face into the cache, then reload so the first paint of the
             captured view resolves to the real face on both passes. */
          await page.evaluate(async () => {
            const families = new Set<string>();
            for (const f of document.fonts) families.add(f.family);
            await Promise.all(
              [...families].map((f) => document.fonts.load(`16px ${f}`).catch(() => undefined)),
            );
          });
          await page.reload();
          await page.waitForLoadState('networkidle');
          /* r438 determinism (route-chunk FOUC): networkidle bounds the
             NETWORK, not the application of an already-fetched sheet —
             the re-pin for the contrast fixes caught the dashboard chunk's
             stylesheet one tick before it applied, and the masthead band
             froze out of the baselines (the live DOM paints it: bandBg
             rgb(30,26,60) measured in the very context). Wait, bounded,
             until every stylesheet link has actually attached (link.sheet
             != null) — the same family of setup waits as the plate and
             fsm-trigger gates above; assertions untouched. */
          await page
            .waitForFunction(
              () => [...document.querySelectorAll('link[rel="stylesheet"]')].every((l) => (l as HTMLLinkElement).sheet != null),
              undefined,
              { timeout: 15_000 },
            )
            .catch(() => undefined);
          await page.evaluate(() => document.fonts.ready);
          // determinism (late section data, capture setup only —
          // assertions and ratios untouched): under CI load a section
          // query occasionally resolves (or exhausts its retries)
          // AFTER networkidle + the settle below, so one pass captures
          // the ErrorBoundary plate («تعذّر تحميل هذا القسم») and the
          // next the loaded section — measured rotating single-page
          // determinism failures (teacher-dark, exams-dark/light,
          // owner-dark across consecutive runs). Wait, bounded, for
          // the plate to be absent BEFORE the settle+park; a plate
          // that persists past the bound still captures (and reports)
          // exactly as before. Text-scoped so the 404 page (same
          // .nf-title class, different words) never waits.
          await page
            .waitForFunction(
              () => {
                const h = document.querySelector('.nf-title');
                return !h || !(h.textContent ?? '').includes('تعذّر تحميل');
              },
              undefined,
              { timeout: 15_000 },
            )
            .catch(() => undefined);
          // r422 determinism (baseline run 49142430075, check 1:
          // admin-dashboard 1280 dark, 2781px): the topbar full-menu
          // trigger mounts only when the session role resolves, after
          // networkidle — one pass captured it, the next had not
          // mounted it yet (expected-vs-actual diff solders the seat
          // beside search). On authed pages wait (bounded) for it to
          // ATTACH before the settle park; display:none seats (≤640)
          // never block; guest pages carry no trigger and skip.
          if (p.role !== 'guest') {
            await page
              .locator('.topbar-fsm-trigger')
              .first()
              .waitFor({ state: width >= 641 ? 'visible' : 'attached', timeout: 20_000 })
              .catch(() => undefined);
          }
          // r416 determinism (capture setup only — the assertions and
          // their ratios are untouched). EVERY page can carry JS rAF
          // springs that `animations: 'disabled'` cannot see (life.ts
          // countTo, 1300ms — landing hero stats, dashboard KPIs, the
          // resume band): the first pinned-renderer regen baked
          // mid-count frames and determinism check 1 failed at 0.01
          // ratio (1248–2796 px) on student-dashboard/login. So on
          // EVERY page: settle past the longest rAF spring, then park
          // every running animation at a fixed phase — finite
          // entrances at their end state, infinite ambient loops at
          // t=0 (their keyframe rest).
          await page.waitForTimeout(1_600);
          // Force-load EVERY declared @font-face now: fonts.ready only
          // covers fonts whose load has STARTED — a late-mounted node
          // (the resume band's display title) can request its face
          // after ready resolved, and the font-display swap then lands
          // between passes (measured: the band title rendered bold in
          // one pass, the lighter fallback in the other — the CI
          // determinism check's stable 1200px delta).
          await page.evaluate(async () => {
            await Promise.all(Array.from(document.fonts, (f) => f.load().catch(() => undefined)));
            await document.fonts.ready;
          });
          // r416 determinism (late-starting loops): the landing's LIFE
          // gate turns [data-life-on] on when the art is 60% visible, so
          // its drift loops can START after the settle — the measured
          // 40k-pixel landing delta was exactly the mid/near drift
          // layers at two arbitrary phases. Park on every frame for a
          // beat: finite entrances jump to their end state, infinite
          // loops CANCEL back to the design's documented static base
          // (the same resting composition the reduced-motion twin uses).
          await page.evaluate(async () => {
            const park = () => {
              for (const a of document.getAnimations()) {
                try {
                  const t = a.effect?.getComputedTiming();
                  const dur = Number(t?.duration ?? 0);
                  const iter = Number(t?.iterations ?? 1);
                  if (iter === Infinity) a.cancel();
                  else if (Number.isFinite(iter) && dur > 0) {
                    a.currentTime = dur * iter;
                    a.pause();
                  } else a.pause();
                } catch {
                  /* a finished/replaced animation — nothing to park */
                }
              }
            };
            const deadline = performance.now() + 1_200;
            while (performance.now() < deadline) {
              park();
              await new Promise((r) => requestAnimationFrame(() => r(null)));
            }
            park();
          });
          if (p.name === 'landing') {
            // The landing's ambient loops park at their resting base via
            // a capture-only override: deterministic regardless of when
            // the screenshot-time disable lands, and regardless of when
            // the LIFE gate (data-life-on at 60% visibility) flips on.
            // Measured: the same 40k/52k-pixel delta on every run — the
            // hero's depth layers and ribbon at an animated phase vs
            // their static base. A persistent rule removes the race.
            await page.evaluate(() => {
              const style = document.createElement('style');
              style.textContent = [
                '.r4-cards .r4-card { animation: none !important; }',
                '.w2-hero-art [data-life-depth], .w2-hero-art [data-life-draw] { animation: none !important; }',
                /* the pointer-parallax seat: the playwright capture can
                   dispatch a pointer position, and --par-x/--par-y shift
                   the depth layers by 8–16px (the stable 40k-pixel
                   landing delta). Park the seat at 0 for the capture. */
                '.w2-hero { --par-x: 0 !important; --par-y: 0 !important; }',
              ].join('\n');
              document.head.appendChild(style);
            });
          }
          // The landing band's seeded perlin texture re-draws per render
          // (JS rAF, invisible to animations:'disabled') — the two landing
          // cells measured 0.02 ratio between consecutive frames; the
          // app pixels themselves are stable (world integration).
          const ratio = p.name === 'landing' ? 0.03 : 0.002;
          expect([...failedApiReads], 'API fixtures must load before taking a pixel baseline').toEqual([]);
          await expect(page).toHaveScreenshot(`${p.name}-${width}-${theme}.png`, {
            fullPage: false,
            animations: 'disabled',
            caret: 'hide',
            maxDiffPixelRatio: ratio,
          });
        });
      });
    }
  }
}
