# CENSUS — lane 2 (public site + brand), motion state at round start

Verified on `origin/main` @ `3b0b4ac9` (life round base). Method: source read of
every lane-2 page/component/style file + grep for motion primitives
(IntersectionObserver / WAAPI / `data-reveal` / `data-w2-reveal` / transitions).

## What already moves (and how)
| Surface | Mechanism | File (home) | Verdict |
|---|---|---|---|
| Route change (all pages) | `WorldRouteTransitions` → `main.w-route-enter` 700ms rise+fade; VT API where supported | `lib/motion/worldTransitions.ts` + `styles/world/theme.css` | owned by lane 1 — consume, don't fork |
| Landing reveals | one IO per root; `[data-w2-reveal]` → `data-w2-in='true'`; CSS: opacity+translateY(14px), `--w-dur-slow --w-ease-out`, delay `×70ms` | `landing/world/reveal.ts` + `world.css` §13 | grammar is test-pinned — upgrade its CURVES, keep grammar |
| Landing hero arrow | `.w2-hero-more-arrow` bob keyframes | `world.css` §13 | keep, retune |
| Sticky CTA | `[data-past-hero='true']` translateY(100%→0) | `world.css` §12 | give it `snappy` |
| FAQ accordion | `grid-template-rows` 0fr→1fr (sanctioned exception) | `world.css` (faq block) | give it `gentle` + real spring |
| Product windows | tablist state swap only — bodies REPLACE, no enter/exit motion; five fixture screens are static HTML | `sections/ProductWindows.tsx` | P1 target: make the windows LIVE |
| Illustrations (16 mk-ill + r359 ArtPlates) | static SVG; `BrandLoader` draw-in only | `components/illustrations/**` + `styles/illustrations.css` | P2 target |
| Auth pages | no entrance motion; inputs use static ring; submit has no morph | `pages/AuthPage.tsx` + `styles/auth/*` | P5 target |
| Register | step swap without directional motion | `pages/RegisterPage.tsx` | P5 target |
| Inner public pages | p369 `data-reveal` grammar (`r369-pages.css` p369 states) — reveals exist but on cubic-bezier only | `landing/r369/index.tsx useReveal` + `PublicShell` | P6: re-curve to springs |
| Edge pages | static scene + mk-ill | `error/ErrorSheetPage.tsx` | inherits P2 life |
| Brand / plates | BrandLogo `animated` draw-in; plates `animated` toggle | `pages/BrandPage.tsx`, `pages/PlatesPage.tsx` | P4/P3 target |

## Gaps = this round (measured)
- Zero springs on the web public surface: every curve is `--w-ease-out/-in-out` cubic-bezier; the one spring token (`--w-ease-spring`) is press-release only.
- Zero ambient life: no breathing/drift anywhere; shapes and seams are still.
- Zero choreography beyond IO delay steps: no shared elements, no count-ups, no scroll-linked progress, no pointer awareness (no tilt/magnet/parallax).
- Product windows show real screens but they never DO anything — no looping demo, no progress ring, no grade arriving, no notification sliding.
- Illustrations are flat; no empty-state reacts to hover/focus.
- Numbers never count up; skeleton→content transitions absent on landing.

## Boundaries found (do not break)
- `landing-funnel.test.tsx` pins `.w2-*` names, 5+5 doors, source-contract reads over 7 files.
- `MK-illustration.test.tsx` pins the 16-name registry + `.mk-ill.illustration[data-mk-ill]` wrapper.
- `r363-reveals-late-mount` + `Reveal.test.tsx` pin the `data-reveal` pending→in grammar and stagger cap.
- `r168b-truthfulness` pins honesty copy and distinct section aria-labels.
- `assets.test.ts` pins `main.tsx` import order (lane 1 file — do not touch).
