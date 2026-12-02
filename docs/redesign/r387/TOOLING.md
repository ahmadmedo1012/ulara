# r387 TOOLING - what each lane actually ran

## Lane P (scroll performance)

### Built here (committed)
- `docs/redesign/r387/scroll-perf.mjs` - the §3.1 instrument. Playwright chromium,
  phone profiles (Pixel 7, iPhone 13: viewport/UA/isMobile/hasTouch), CDP
  `Emulation.setCPUThrottlingRate` (4x and 6x), real `Input.dispatchTouchEvent`
  drags for touch scroll. Injected before navigation: PerformanceObserver for
  `longtask`, `long-animation-frame` (LoAF with script attribution incl. char
  position + forcedStyleAndLayoutDuration), `layout-shift` (CLS), and a rAF delta
  sampler (the probe reads no layout - an earlier version's scrollY read forced
  ~15-25ms layout per scroll and was removed). CDP `Tracing`
  (devtools.timeline, frame, v8.execute, blink.user_timing, loading; --trace adds
  toplevel/cc/gpu/benchmark/viz + debug cats) with a main-thread breakdown
  (Scripting/Rendering/Layout/Paint/Composite per second), layout invalidation
  count, forced-layout stack count, scroll-handler count. Flags: --role (session
  over the e2e mock transport), --stub (seeded long lists), --exam-start,
  --click/--scroller (sheets/drawers and the .content inner scroller), --css
  (A/B arms), --anims/--commits (React fiber commit attribution)/--transitions,
  --profile (V8 sampling), --rm (prefers-reduced-motion arm), --layers (CDP
  LayerTree count + memory estimate; enable must come after navigation - this
  headless build drops the domain across page load).
- `docs/redesign/r387/scroll-perf-gecko.mjs` - Firefox relative check (no CDP:
  rAF sampler + mouse wheel, no throttle). Ran: landing p95 83-99ms vs /help 16.7
  (relative ordering matched chromium; absolute numbers not comparable).
- `docs/redesign/r387/capture.ts --seats` (shared eyes tool): viewport-true seat
  sweeps; used for the landing phone-pin verdict (V1-L1).

### Used from the repo
- Gates per patch: `scripts/verify-parity-export.mjs`, `scripts/check-colors.sh
  --strict`, `scripts/check-raw-css.sh --strict`, `scripts/check-motion-tokens.sh`,
  `tsc` (frontend), vitest shards (motion/sheet/Lenis suites).
- `frontend/tests/e2e/fixtures/mock-transport.ts` + stress fixtures as the
  DB-less serving contract for every measured run.

### Tried, did not work here (recorded, not hidden)
- `Input.synthesizeScrollGesture`: no-op in this headless chromium (scrollY
  stays 0 even on a trivial page) - touch scroll is driven by manual
  dispatchTouchEvent drags instead.
- WebKit: cannot launch in this sandbox (missing libgtk-4.so.1,
  libevent-2.1.so.7, libgstcodecparsers-1.0.so.0, libavif.so.13). No WebKit
  numbers exist; recorded in LEDGER-p.
- Chromium pointer emulation cannot produce fine-primary + coarse-secondary
  (iPad desktop-class, touch laptop): touch emulation flips the primary pointer
  to coarse. Recorded in the Lenis any-coarse gate commit (27ffe3a).

### Not run (out of lane P scope or unavailable in this sandbox)
- Lighthouse/@lhci/cli, @axe-core/playwright, pa11y, stylelint, knip, jscpd,
  madge, sharp, pyftsubset, svgo, culori, source-map-explorer,
  @playwright/experimental-ct, Playwright MCP, the production site.
- Network fast-3G throttling: not applied; scroll smoothness is CPU-bound and
  the mock transport serves locally. If a network-sensitive page appears, add
  `Network.emulateNetworkConditions` to scroll-perf.mjs.
