import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { pdfWorkerBackport } from './pdf-worker-backport';
import { visualizer } from 'rollup-plugin-visualizer';
import path from 'node:path';
import { createRequire } from 'node:module';
/* r378 WP2 (D02): the /app sheet's release facts (APK size, sha256,
   version) baked in at build time from the release assets. */
import { apkRelease } from './apk-release-plugin';
import { routePreloadHtml } from './route-preload-html';

// r360 F1 — the async stylesheet seat. The landing's boot plate is the
// designed parse-time first frame (an opaque fixed cover with its own
// inline styles), so the emitted sheet's render-blocking seat bought
// nothing but ~0.9s of projected FCP on throttled mobile. This plugin
// rewrites the built sheet link to ship NON-blocking — media="print"
// (never blocks rendering) + a high-priority `preload` twin so the
// download keeps its old priority — and the head bootstrap script in
// index.html applies it (media→all) on load, gated against the boot
// plate's fade (the plate never reveals an unstyled frame; a 4s
// stuck-sheet fallback forces the fade). Dev mode is untouched (the
// stylesheet link only exists in the build output; `apply: 'build'`).
function asyncStylesheet(): Plugin {
  return {
    name: 'ulara-async-stylesheet',
    apply: 'build',
    transformIndexHtml: {
      order: 'post',
      handler(html) {
        return html.replace(
          /<link rel="stylesheet" crossorigin href="([^"]+)">/g,
          '<link rel="preload" as="style" crossorigin href="$1" />\n    <link rel="stylesheet" crossorigin href="$1" media="print" data-ula-async-css />',
        );
      },
    },
  };
}

// Opt-in bundle analysis: `BUNDLE_REPORT=1 npm run build` (or
// `npm run build:report`, which sets the flag) writes
// dist/bundle-report.html. Zero cost when the flag is absent.
const enableBundleReport = !!process.env.BUNDLE_REPORT;

/* r397 P4.0 — the react-router 7 `import` condition resolves to
   dist/development by default, so a production vite build shipped the
   development router chunk (measured 23.1 KB gz inside the react
   chunk on the r397-integration head; react-dom itself already
   resolves to the .production.min build). The production files are NOT
   listed in react-router's exports map, so the alias points at the
   resolved on-disk paths (require.resolve survives hoisting). The
   regexes keep `react-router-dom` (a different package) untouched.
   Dev and vitest keep the development build (better warnings); only
   `vite build` swaps the files. Measured on the branch head: react
   chunk 57.0 → see the check-bundle-size.mjs run in the r397 ledger. */
const routerPkgDir = path.dirname(
  createRequire(import.meta.url).resolve('react-router/package.json'),
);
const routerProductionAlias = [
  { find: /^react-router$/, replacement: path.join(routerPkgDir, 'dist/production/index.mjs') },
  { find: /^react-router\/dom$/, replacement: path.join(routerPkgDir, 'dist/production/dom-export.mjs') },
];

export default defineConfig(({ command }) => ({
  plugins: [
    react(),
    asyncStylesheet(),
    pdfWorkerBackport(),
    apkRelease(),
    routePreloadHtml(),
    ...(enableBundleReport
      ? [visualizer({ filename: 'dist/bundle-report.html', template: 'sunburst', gzipSize: true })]
      : []),
  ],
  // The `@/` alias mirrors vitest.config.ts so the two runners agree:
  // `@/…` imports resolve identically in tests and in the build (the
  // doc-comments in lib/scrollLock.ts + lib/overlayStack.ts instruct
  // contributors to use it). The `@shared/` alias points at the
  // REPO-ROOT shared/ directory (R320 §C — shared/testAccounts.ts is
  // the consumer entry for the test-account table); it is mirrored in
  // vitest.config.ts and in the tsconfig paths — keep the three in sync.
  resolve: {
    alias: [
      ...(command === 'build' ? routerProductionAlias : []),
      { find: '@', replacement: path.resolve(__dirname, 'src') },
      { find: '@shared', replacement: path.resolve(__dirname, '..', 'shared') },
    ],
  },
  server: {
    port: 5173,
    proxy: {
      '/api': {
        // Dev-only override: VITE_API_TARGET lets a local UI iterate
        // against a remote API (e.g. the production deployment) without
        // booting the backend. Unset → the canonical localhost:4000.
        target: process.env.VITE_API_TARGET || 'http://localhost:4000',
        changeOrigin: true,
        secure: false,
        // r451: a REMOTE target sets its refresh cookie with `Secure`
        // (and SameSite=Strict). The proxied browser context is plain
        // http on localhost, where that cookie is refused after the
        // first rotation — the second /auth/refresh ships the dead
        // token and the session dies mid-boot. The dev proxy strips
        // the cookie's Secure/SameSite/Partitioned attributes on the
        // way through: same value, same httpOnly, localhost-only
        // storage. Production serves https directly and never sees
        // this path, so the hardening contract is untouched.
        configure: (proxy) => {
          proxy.on('proxyRes', (proxyRes) => {
            const raw = proxyRes.headers['set-cookie'];
            if (!raw) return;
            const stripped = (Array.isArray(raw) ? raw : [raw]).map((c) =>
              c.replace(/;\s*secure/gi, '')
                .replace(/;\s*samesite=[^;]+/gi, '; SameSite=Lax')
                .replace(/;\s*partitioned/gi, ''),
            );
            proxyRes.headers['set-cookie'] = stripped;
          });
        },
      },
    },
  },
  // r292: the audit protocol (DESIGN.md §9d / the surface-inventory
  // header) captures its baseline against the BUILT app via
  // `vite preview` — never the dev server — but the proxy lived only
  // under `server`, so preview runs could not reach the API at all
  // (role-guarded routes would all render error states). `preview`
  // mirrors the dev proxy exactly; the same VITE_API_TARGET override
  // applies.
  preview: {
    port: 4173,
    proxy: {
      '/api': {
        target: process.env.VITE_API_TARGET || 'http://localhost:4000',
        changeOrigin: true,
        secure: false,
        // same remote-target cookie contract as server.proxy above
        configure: (proxy) => {
          proxy.on('proxyRes', (proxyRes) => {
            const raw = proxyRes.headers['set-cookie'];
            if (!raw) return;
            proxyRes.headers['set-cookie'] = (Array.isArray(raw) ? raw : [raw]).map((c) =>
              c.replace(/;\s*secure/gi, '')
                .replace(/;\s*samesite=[^;]+/gi, '; SameSite=Lax')
                .replace(/;\s*partitioned/gi, ''),
            );
          });
        },
      },
    },
  },
  build: {
    outDir: 'dist',
    // Render free tier = 512 MB RAM: skip the gzip-size pass (it holds every
    // chunk in memory) and keep minify on esbuild — both keep peak RSS low.
    reportCompressedSize: false,
    // No production sourcemaps: the repo has no error-tracking consumer
    // (no sentry/bugsnag), so public .map files only added ~5.9 MB to the
    // deploy and exposed the full client source. Local debugging can
    // flip this to true (or 'hidden' for unreferenced maps).
    sourcemap: false,
    target: 'es2022',
    chunkSizeWarningLimit: 600,
    rollupOptions: {
      output: {
        /* r397 P4.0 measured note — do NOT set
           `strictExecutionOrder: true` here: vite's entry interop
           collapses to a 0.1 KB stub and the total jumped to 909.7 KB
           gz (measured). The app-common group below ships with NO
           circular-chunk warnings in the build log and no entry→
           app-common import edge (verified via the dist/index.html
           modulepreload list), so execution order is safe without
           it; npm test + the e2e suite re-verify behavior. */
        // Static manualChunks — the previous function form was over-eager:
        // grouping every node_module into named chunks (vendor / vendor-icons
        // / vendor-charts) ended up putting modules with mutual dependencies
        // into different output chunks, producing a TDZ error at runtime
        // ("Cannot access 'de' before initialization"). The static list only
        // pins the explicit packages we list; everything else stays in the
        // page chunks where Rollup can resolve init order on its own.
        // r384 (vite 8 / rolldown): manualChunks object form is gone; the
        // same four named vendor chunks via codeSplitting groups.
        codeSplitting: {
          /* r397 P4.0 note — do NOT reach for
             `experimentalInlineCommonChunks` to fight chunk
             fragmentation: measured 931.3 KB gz total (up from 879.6)
             with a broken 0.1 KB entry stub, because inlining duplicates
             the module into every consumer and `preserveEntrySignatures:
             false` restructures the vite entry. Dead end — documented. */
          groups: [
            { name: 'react', test: /node_modules[\\/](react|react-dom|react-router-dom|react-router|scheduler)[\\/]/, priority: 40 },
            { name: 'query', test: /node_modules[\\/]@tanstack[\\/](react-query|query-core)[\\/]/, priority: 30 },
            { name: 'charts', test: /node_modules[\\/](chart\.js|react-chartjs-2|@kurkle)[\\/]/, priority: 20 },
            { name: 'experience', test: /src[\\/]components[\\/]landing[\\/]experience[\\/]/, priority: 35 },
            { name: 'lucide', test: /node_modules[\\/]lucide-react[\\/]/, priority: 10 },
            /* r397 P4.0 — the 67 sub-2KB gz chunks (41.3 KB gz total)
               were auto-created micro-common chunks (RegCross,
               roleLabels, StatusChip…): one wrapper + one gzip
               dictionary per module. Merge route-surface component
               families shared by 2+ importers into a single
               app-common chunk — same module instances, no
               duplication, only fewer chunk boundaries. lib/, layout/
               overlays/ and motion stay OUT: the entry imports them,
               so grouping them would put the whole merged chunk on
               the public boot path (measured: app-common 120.5 KB gz
               + charts preloaded for every visitor — a boot-path
               regression r360-F1's split specifically prevents). */
            {
              name: 'app-common',
              test: /src[\\/]components[\\/](patterns|primitives|illustrations|error|student|teacher|admin|owner|quality|institutional|community|exams|curriculum|account|charts|pdf|ai)[\\/]/,
              minShareCount: 2,
              priority: 5,
              /* Keep the entry's own modules (toast, scrollLock,
                 stores, motion/overlays…) OUT of this chunk: they are
                 shared by the entry too, so recursively including the
                 captured modules' dependencies drags them in and puts
                 the whole merged chunk on the public boot path
                 (measured: app-common 66.9–120.5 KB gz preloaded for
                 every visitor). strictExecutionOrder guards the
                 dep-free chunk graph. */
              includeDependenciesRecursively: false,
            },
          ],
        },
      },
    },
  },
}));
