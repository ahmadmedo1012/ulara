# B1 numbers: Ulara mobile vs three learning apps

Honesty first. The competitor figures below are measured by third parties from the apps' **web sites or public design systems**, not from their mobile apps. No source publishes mobile motion, empty/loading states or Arabic typography for these apps, so those cells say "no public number". Ulara figures are read from this repo (shared/design-tokens.json, src/components/ui, app/student/*).

| axis | Ulara (before this slice) | Duolingo (web) | Khan Academy (Wonder Blocks) | Coursera (web) | platform rule |
|---|---|---|---|---|---|
| tap target | pressables floor 48 (touchFloor); decorative boxes 32 to 44 are not pressables | buttons 44 / 46 / 48 / 52 px; 18 px close glyph | no public number | button 36 px, input 48 px | Material 48 dp, Apple 44 pt |
| body size | 14 / 21 (1.5) | 17 / 20 | 16 / 22 | 16 / 24 | n/a |
| smallest text | 11 / 16 (xs) | 15 px button caps | 12 / 16 label small | 12 / 18 meta | n/a |
| share of text at 11 to 12 px | 827 of 1334 `<T variant>` uses (xs 433 + sm 394) = 62% | no public number | no public number | no public number | n/a |
| spacing ladder | 19 rungs 2..240, 1106 `sp[]` uses vs 376 raw literals; 10 off the ladder | 16 / 24 common gaps | 8-based: 4 8 16 24 32 48 | 2 4 8 12 16 24 32 | n/a |
| motion durations | 120 / 220 / 380 / 520 / 700 ms, one ease (0.34, 1.56, 0.64, 1) | no public number | no public number | no public number | Material 3: short 50 to 200, medium 250 to 400 ms |
| loading state | two skeleton systems: pulse (86 files), shimmer (23 files); shimmer was not hidden from screen readers | no public number | no public number | no public number | n/a |
| Arabic typography | Readex Pro, no tracking, leading floor 1.35 at any font scale | Latin faces, no Arabic number published | Lato, no Arabic number published | Source Sans, no Arabic number published | n/a |

## What the numbers say
1. Type is the real gap, not touch. Ulara's own doc names a 13 px Arabic floor, yet 62% of text sat at 11 or 12 px, below the smallest style of every benchmarked system (12 px) and 4 to 6 px under their body sizes.
2. Touch is ahead of two of the three (Coursera 36, Duolingo down to 44) and level with Material.
3. Spacing and motion are tokenised and tested against the web; the remaining leaks are small (10 literals, 15 fontSize literals).
4. Loading is split in two families, with an accessibility difference between them.

## Sources
- https://ds.dotui.org/systems/duolingo (measured from duolingo.com)
- https://getappdesign.md/designs/coursera and https://www.shadcn.io/design/coursera/raw (measured from coursera.org)
- https://www.designsystems.one/design-systems/khan-wonder-blocks (community restatement of Wonder Blocks, medium confidence, no per-field sources)
- https://m3.material.io/styles/motion/easing-and-duration/tokens-specs
- https://m3.material.io/foundations/layout/grids-spacing/density and https://developer.apple.com/design/human-interface-guidelines/accessibility.md (from B1-BENCHMARK.md)

## Changed in this slice (tokens and components only)
| item | before | after |
|---|---|---|
| type.xs / type.sm | 11 / 16 and 12 / 18 | 12 / 18 and 13 / 20 (prose floor 13, metadata floor 12) |
| shimmer Skeleton a11y | bones announced | hidden, same rule as the pulse skeleton, 2 tests |
| fontSize 15 literals in inputs, sheet, report form | 5 | 0 (type.bodyLg, 16) |
| off-ladder gap/padding/margin literals | 10 | 0 outside TabBar (allowlisted, fit-tuned) |
| design-law rules | 10 | 13 (fontSize < 12, fontSize 15, off-ladder spacing), each mutation-checked |
