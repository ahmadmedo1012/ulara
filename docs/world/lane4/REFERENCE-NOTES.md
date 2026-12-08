# Lane 4 — reference notes (what we studied, what we took, honest method)

Method, honestly stated: the lane brief asks for the reference apps opened at
390px and 1440px with Playwright and measured. From this sandbox the native
apps (Headspace, Notion mobile, Khan Academy app, Coursera app, Duolingo app)
cannot be instrumented — they are store binaries, not pages. What WAS measured
and studied, with citations:

1. The two references that are actual PLATFORM SPECIFICATIONS (Material 3,
   Apple HIG) — their published numbers, read from the source pages.
2. The published design-system case studies of the app references
   (Headspace's own design team talks; Notion/Khan/Coursera product notes —
   carried over from `apps/mobile/docs/phase-app/B1-BENCHMARK.md`, which this
   file extends).
3. The repo's own device measurements (B1-NUMBERS.md, the r366 capture rig).
4. The ULARA world contract itself (§3 of the lane brief) — which encodes
   these findings as the binding token values.

## Measured platform numbers → contract tokens

| Reference measurement | Source | Contract token it validates |
|---|---|---|
| Material 3: "short" duration = 200ms with standard easing for selection controls; M3 Expressive effect curves start at cubic-bezier(0.34, 0.80, 0.34, 1.00) | m3.material.io/styles/motion/easing-and-duration/tokens-specs, /styles/motion/overview/specs | `--w-dur-fast 160ms` sits just under M3 short; the press spring `--w-ease-spring (0.34, 1.56, 0.64, 1)` is the same family as M3's expressive effect curves (0.34 lead-in, >1 overshoot) |
| Apple HIG: a button needs a hit region of at least 44×44 pt; 28×28 pt is the smallest control accepted | developer.apple.com/design/human-interface-guidelines/accessibility, /buttons | `--w-touch 44px` (floor) + `--w-control-h 48px`; the app pins 48dp controls with the 44 floor in `scaledTouchFloor()` |
| Android: "each interactive UI element … at least 48dp × 48dp. Larger is even better" | m3.material.io/foundations/layout (density) + Android guidance | the app's 48dp `touchFloor` (design-law enforced) |
| WCAG 2.2: 24×24 CSS px minimum (AA), 44×44 AAA | WCAG 2.2 Target Size | both exceeded app-wide |
| Arabic body typography: 1.6–1.8 line height for Arabic vs 1.4–1.5 English; body sweet spot 16–18pt; nothing below 14px | mikdam.com/arabic-typography-in-ui, kijoo.agency/ux-patterns-arabic-applications, barmg3.com | `--w-fs-body 1rem` + `--w-lh-body 1.8` (the app's new 16/29 rung); the app's 13px caption stays the smallest PROSE rung, 12px is metadata-only |
| Headspace: warm cream canvas, slow easing set, hand-drawn illustration for empty/onboarding moments, gentle rounded characters | webdesignhot.com/design.md/headspace/ (via B1), raw.studio/blog/how-headspace-designs-for-mindfulness, pmnorthstar.in (case study) | warm paper `--w-paper` family + the flat shape palette `--w-shape-*` + slow `--w-dur-slow 420ms` entrances on ease-out |
| Notion mobile: short routes to common destinations, home tabs | 21notion.com/en/notion-updates/mobile-home-tabs | the app's role tab bar / side rail structure (kept, re-keyed) |
| Khan Academy: subject → mastery → exercise; fixed bottom actions | swipefile.design (via B1) | the "الخطوة التالية" hero card pattern (kept, re-keyed) |
| Duolingo (flow insight ONLY, never its game vocabulary): one guided path | blog.duolingo.com/new-duolingo-home-screen-design | the single next-step hero per role home |

## What this lane did NOT re-measure (honesty ledger)
- Frame-time traces on reference apps (their binaries are not instrumentable
  from here). The soak rig measures OUR frames on real emulators instead.
- 1440px desktop passes of the reference apps (lane 4's surface is phones and
  tablets; the web lanes own 1440px).
- Any reference app's exact easing/duration VALUES beyond what their published
  specs state (M3/HIG publish numbers; the apps do not — their case studies
  describe the feel in prose, which we map to the contract family, not copy).

## Legality
Nothing (SVG paths, illustrations, icons, fonts, text, code) was copied from
any reference. Only SYSTEMS were studied: proportions, durations, target
sizes, leading ratios, structure. All ULARA art is original (the r359
printmaking grammar, re-keyed to the world palette in `RnArt.tsx`).
