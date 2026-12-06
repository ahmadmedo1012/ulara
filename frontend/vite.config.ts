import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { pdfWorkerBackport } from './pdf-worker-backport';
import { visualizer } from 'rollup-plugin-visualizer';
import path from 'node:path';
/* r378 WP2 (D02): the /app sheet's release facts (APK size, sha256,
   version) baked in at build time from the release assets. */
import { apkRelease } from './apk-release-plugin';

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

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [
    react(),
    asyncStylesheet(),
    pdfWorkerBackport(),
    apkRelease(),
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
  // vitest.config.ts and the tsconfig paths — keep the three in sync.
  resolve: {
    alias: {
      '@': path.resolve(__dirname, 'src'),
      '@shared': path.resolve(__dirname, '..', 'shared'),
    },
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
          groups: [
            { name: 'react', test: /node_modules[\\/](react|react-dom|react-router-dom|react-router|scheduler)[\\/]/, priority: 40 },
            { name: 'query', test: /node_modules[\\/]@tanstack[\\/](react-query|query-core)[\\/]/, priority: 30 },
            { name: 'charts', test: /node_modules[\\/](chart\.js|react-chartjs-2|@kurkle)[\\/]/, priority: 20 },
            { name: 'experience', test: /src[\\/]components[\\/]landing[\\/]experience[\\/]/, priority: 35 },
            { name: 'lucide', test: /node_modules[\\/]lucide-react[\\/]/, priority: 10 },
          ],
        },
      },
    },
  },
});
