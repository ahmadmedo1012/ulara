# Lane 4 — Benchmark 2 (extends B1-BENCHMARK.md)

B1 (apps/mobile/docs/phase-app/B1-BENCHMARK.md) established the product-flow
benchmarks (Duolingo's guided path, Notion's home tabs, Khan's mastery flow,
Coursera's continue-learning home). This second study is the WORLD-REBUILD
benchmark: what the 2026 platform specs and typography research say the
re-keyed app must hit, with fresh citations, and how the app now measures
against them.

## The fresh study (cited)

1. **Touch targets** — WCAG 2.2 (24px AA / 44px AAA), Apple HIG (44×44pt hit
   region, 28pt smallest control), Android (48dp recommended, "larger is even
   better"). Sources: WCAG 2.2 Target Size;
   developer.apple.com/design/human-interface-guidelines/accessibility;
   m3.material.io/foundations/layout. Cross-comparison with measured kit
   controls: appetiteui.com/blog/touch-target-size-ios-android (Nov 2026).
   **Ulara now:** 48dp floor everywhere (design-law enforced, static scan),
   controls 48dp, `scaledTouchFloor()` grows with OS font scale.

2. **Motion family** — Material 3's motion token spec: "short" 200ms for
   selection controls; M3 Expressive effect curves begin
   cubic-bezier(0.34, 0.80, 0.34, 1.00) (damping-style overshoot).
   Sources: m3.material.io/styles/motion/easing-and-duration/tokens-specs,
   m3.material.io/styles/motion/overview/specs.
   **Ulara now:** ONE family — ease-out (0.22, 1, 0.36, 1) for entrances and
   state changes, (0.65, 0, 0.35, 1) reserved for cross-fades, the spring
   (0.34, 1.56, 0.64, 1) for press release ONLY; durations 90/160/260/420/700
   (press feedback ≤ 100ms — just under M3 "short"); reduce-motion twin
   collapses to 1ms. Machine-pinned in `src/motion/presets.test.ts`.

3. **Arabic type** — 2026 practitioner research converges: Arabic body wants
   16–18pt with 1.6–1.8 leading (vs 1.4–1.5 English), and nothing below 14px
   for body prose. Sources: mikdam.com/arabic-typography-in-ui;
   kijoo.agency/ux-patterns-arabic-applications; barmg3.com/blog/arabic-typography-for-ui.
   **Ulara now:** body 16/29 (1.8), lead 19/32, caption 13/22 (1.7, never
   prose), metadata floor 12/18; the whole ladder survives fontScale 1→2
   (`scaleLineHeight`, `wrapLineLimit`, `scaledTouchFloor` — pinned by tests).

4. **Calm identity** — Headspace's design system is the canonical calm
   reference: warm cream canvas, one warm signal color, hand-drawn flat
   illustration for empty/onboarding moments, gentle animations (never
   bouncy UI chrome). Sources: raw.studio's "How Headspace Designs for
   Mindfulness"; standards.site/examples/headspace; webdesignhot.com (B1).
   **Ulara now:** warm paper #FBF6EC + deep ink #1E1A3C + one amber signal
   (fills only, ink labels), original flat-shape art plates re-keyed to the
   ink/paper/amber grammar, motion on the single ease-out family.

## Gap table (world contract vs the app after this lane)

| axis | benchmark norm | Ulara app (this branch) | gap |
|---|---|---|---|
| palette | warm, one signal, AA both themes | paper/ink/amber re-keyed; AA machine-pinned (contrast.test) | closed |
| tactile controls | physical press, immediate feedback | 2dp travel + spring release + inset edge; ≤100ms | closed |
| targets | 44pt/48dp | 48dp floor, design-law scan | none (already B2.1) |
| type | 16pt/1.8 Arabic body | 16/29 + leading floors to 200% | closed |
| motion | one family, reduced-motion twin | 90/160/260/420/700 + twins | closed |
| themes | system default | system default (B2.2 already) | none |
| evidence | measured, not asserted | capture rig on this branch + jest pins | running (see CENSUS) |
