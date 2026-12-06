# lottie-animation — applied

Scope: N/A medium — the repo ships no Lottie/dotLottie file (grep: 0 references) and no runtime.
Method applied to the nearest real surface: our SVG/CSS illustration seats.

Findings
1. The skill's decision table ("SVG+CSS for simple, Lottie for designer-authored AE") resolves to
   SVG/CSS here — the illustrations are hand-authored and animate with CSS.
2. Adding a Lottie runtime would add ~50 KB gz against a 878 KB ceiling for no new capability.
3. Its export checklist (no expressions, single composition, themeable fills) is satisfied by our
   SVG asset pipeline and its `currentColor` discipline.

Status: N/A medium; principles applied; runtime not added (bundle law).
