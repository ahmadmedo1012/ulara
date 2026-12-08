# TYPE-AUDIT — P3 (fonts are half of "alive")

## What actually ships (verified, not assumed)
- `styles/fonts.css` defines self-hosted `@font-face` for: Jomhuria (400,
  arabic+latin), Reem Kufi (500/600/700, arabic+latin), Aref Ruqaa (400/700),
  Amiri (400/700), IBM Plex Sans Arabic (400/500/600/700, arabic+latin
  subsets), Geist Mono (400/500 latin).
- Live pairing via `tokens.css`: `--font-sans` = IBM Plex Sans Arabic (+ metric
  fallback), `--font-display` = Reem Kufi → IBM Plex, `--font-mono` = Geist
  Mono, `--font-editorial` = Amiri (serif, used sparingly), `--font-monumental`
  = Jomhuria.
- 17 `size-adjust`/`ascent-override` metric-matched fallback faces (CLS≈0);
  `index.html` preloads the Plex 400 arabic subset (+600; the 700 preload was
  deliberately retired by R322 as dead weight).
- `font-display`: swap for IBM Plex (the LCP-critical family), optional for
  the display/ornamental faces (correct: they may miss first paint).

## Specimen test (measured in the lab, this round)
Rendered at 12–96px, light+dark, RTL: the shipped subsets carry ALL harakat
glyphs — verified with fonttools against the woff2 cmaps (hamza U+0621,
fatha/damma/kasra/shadda/tanwin all present in ibm-plex + reem-kufi arabic
subsets; Aref Ruqaa lacks only the lam-alef ligature codepoint, a non-issue).
Display-size damma shows the normal Arabic mark air-gap (~96px) — NOT a
shaping defect; codepoints and word integrity were verified in the DOM
(`أُلارا` = [0623,064F,0644,0627,0631,0627], single rect).

## Decision (measured, honest)
KEEP the current pairing. It already satisfies every brief requirement:
OFL/self-hosted, Arabic-first, tabular Latin numerals through the ONE
formatter (`utils/numbers` — Latin digits, Arabic `٪`/`٫` preserved),
metric-matched fallbacks, preloaded LCP face. Swapping the display face
"because the brief lists candidates" without a specimen win would be
churn. What the round DID add to type life:
- `<LifeHeading>` word-level kinetic component (words only; RM plain);
- `text-wrap: balance` on display seats of the lab;
- weight ≤ 600 + rung-riding sizes enforced through the existing type gate.

## Deferred with a plan (recorded, not hidden)
1. IBM Plex Sans Arabic ships static weights 400–700; a variable font would
   enable weight-shift-on-nav typographic life. Candidate test: Readex Pro
   variable vs Plex static at 12–72px, light/dark, before any swap. Needs a
   real-browser A/B + CLS re-pin → next round, through lane 1 only.
2. Reem Kufi's geometric letterforms read ambiguous at screenshot
   resolution (the fresh-eyes reviewer's round-1 "broken joins" claim was
   disproven at DOM/codepoint level). If the owner wants stricter
   legibility for mark-bearing display runs, test Noto Kufi Arabic as the
   display seat with the SAME fallbacks — specimen first, never a blind swap.
3. Per-family OG images remain a known leftover (not a type issue; listed in
   the brief's leftovers).
