# Lane 2 — Reference Notes (measured 2026-12-08)

Method: Playwright, 390 px and 1440 px, computed-style probes + stylesheet sweep for
cubic-bezier/duration frequency; raw JSON in scratchpad `render/ref-measure.json`
(scratch evidence, not committed). We studied systems, never assets.

## Headspace (www.headspace.com)
- **Canvas**: warm off-white; friendly bold sans ("Headspace Apercu"); h2 24→48 px,
  lh 1.1–1.2; body 16 px.
- **CTA**: radius 32 px (full pill at h 33–58), bold 700, 14–16 px; solid fill with a
  **2 px flat bottom shadow** (`0 2px 0 rgba(65,61,69,.2)`) → the tactile "pressed
  object" look, no blur. → maps to contract `--w-r-pill` + `--w-press-*`.
- **Motion**: ONE curve dominates (144 uses): `cubic-bezier(0.32, 0.94, 0.6, 1)` ≈
  contract `--w-ease-out` (0.22,1,0.36,1). Durations 0.3 s / 0.4 s. Page height ~8.1k.
- **World feel**: flat illustration everywhere, generous vertical air, illustration sits
  BESIDE text at ~40% width, never behind it.

## Minerva (www.minerva.edu)
- **Canvas**: `#F9F8F6` warm paper (≈ `--w-paper`), black ink, body **22 px / lh 1.5**
  (editorial generosity — we adopt the generous leading, keep 16–19 px body).
- **Type**: display serif (Chronicledisp) weight 300; h1 121.6 px @1440, 70.4 @390,
  lh 1.1; h2 50 px lh 1.09. → our `--w-fs-display` clamp(2.75→5.5rem) matches the
  390 ratio; Reem Kufi 500 replaces the serif at similar scale.
- **CTA**: amber fill `rgb(240,135,30)` with **black text**, radius 25 px, h 51,
  fs 22 → confirms the contract: AMBER = fill with ink text, pill-ish radius.
- **Links/info**: royal blue `rgb(16,50,207)` — exactly the contract's royal-as-link.
- **Structure**: one confident statement hero, three-pillar model, outcomes blocks.
- **Motion**: short 0.15 s micro, 1.25–3 s scene drifts; spring
  `0.175,0.885,0.32,1.275` for pops.

## Zero (learnwithzero.com)
- **CTA (the tactile recipe, verbatim match to the contract)**:
  primary: `inset 0 1px 0 rgba(255,255,255,.16), inset 0 -3px 0 rgba(0,0,0,.5),
  0 0 0 1px #121413, 0 …` radius 18, h 50–56, fs 17–18 → = `--w-press-primary`.
  quiet: `inset 0 -4px 0 rgba(0,0,0,.07), 0 0 0 1px rgba(0,0,0,.06),
  0 12px 22px -14px rgba(0,0,0,.3)` → = `--w-press-quiet`.
- **Inputs**: pill 999 px search, h 44.
- **Product previews**: real screens in a device/window frame — the model for our
  product windows.
- **Motion**: `0.2,0.8,0.2,1` (≈ our ease-out), spring `0.3,1.45,0.45,1` (≈
  `--w-ease-spring`), reduced-motion `0.01ms` (= our 1 ms kill).
- **Page**: long (10–12k) with heavy sections.

## SOAS (www.soas.ac.uk)
- Dark canvas #080808 with amber accent CTA (`rgb(242,169,0)`, BLACK text, radius 4,
  h 42–44). Serif display Canela 300; h2 40–50 px lh 1.25.
- **Question-led IA**: headings are questions → our FAQ + section eyebrow pattern.
- Pill search input 9999 px h 48–60. Motion: standard `0.4,0,0.2,1` family, 0.15–0.5 s.

## Getty Tracing Art (getty.edu/tracingart)
- **Scroll-story**: 76–81k px long scroll, tiny per-step reveals; ease
  `0.25,0.46,0.45,0.94`, durations 0.2/0.8 s. Light page weight per step.
- Take: the journey band uses step-pinned scrub feel, but compositor-only transforms.

## Stripe / Linear / Vercel (marketing polish)
- Stripe: h1 34→48 lh 1.03–1.15; minimal 4 px radius (contrast to our pill world — we
  keep the contract pills).
- Linear: pill nav (9999), dark, ease `0.32,0.72,0,1`; durations 0.2/0.5 s; layered
  shadows on light button (`0 8px 2px, 0 5px 2px, 0 3px 2px, 0 1px 1px`).
- Vercel: `#FAFAFA` light, h1 48→64 lh 1–1.17, durations 0.15/0.2/0.3 s.
- Take: reveal durations 0.2–0.5 s + instant micro (0.1 s) — matches
  `--w-dur-fast/base`; perceived speed = no long-blocking animation above the fold.

## Synthesis → contract compliance decisions for lane 2
1. Buttons: contract `--w-press-*` recipes verbatim (Zero/Headspace measured match);
   control height 48–56 desktop, 44+ touch; radius: pills for CTAs and chips,
   `--w-r-md` inputs, `--w-r-lg` cards, `--w-r-xl` feature panels.
2. Amber: fill + ink text (Minerva/SOAS measured) — never small text on paper.
3. Hero: one statement sentence at `--w-fs-display` with generous lh (1.3 Arabic),
   Reem Kufi 500; primary CTA immediately visible; shapes beside/behind at low ink
   density, never clipping text.
4. Product windows: window chrome (traffic dots → we use ULARA-original dot bar), real
   fixture data, tabbed on phone (Zero's preview grammar).
5. Reveal: IntersectionObserver, transform/opacity, `--w-ease-out`,
   `--w-dur-base` (260 ms) rise ~12 px; stagger 60–90 ms; reduced-motion instant.
6. Section rhythm: ~96–128 px (`--w-s8/s9`) desktop, 64–80 mobile; one continuous paper
   ground — sections differentiate by paper-2/paper-3 bands with soft seam arcs, no
   hard cut edges (Headspace's continuous canvas).
7. Long scroll but light: lazy bands below fold, no three.js, no photo hero (LCP-safe).

## Contract deviations observed in references (kept contract anyway)
- Minerva body 22 px (we keep 16–19: Arabic long-line wrapping at 22 px on 390 is
  unsafe at 200 % zoom). Proposal logged in REQUESTS.md as optional `--w-fs-lead`
  bump usage for feature paragraphs.
- Zero radius 18 on primary CTA (we use `--w-r-pill` per contract §3.2).
