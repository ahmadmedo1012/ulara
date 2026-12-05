# gsap-web — applied

Scope: the web animation recipe set (entrances, masks, wipes, marquees).
Method: each recipe checked against the shipped equivalent.

Findings
1. Mask reveal → `mask-word-rise`; wipe → `reveal-line-wipe-ltr`; rise → `reveal-rise`;
   marquee → the `roll/marquee` windows in the landing sheets (intentional clips, commented).
2. All of them ride tokens and the reduced-motion belt, which the skill's recipes leave to the maker.
3. The recipes that would import GSAP are skipped (see gsap-core) — the CSS versions are lighter and
   already measured on this codebase.

Status: applied; every recipe has a native counterpart in the repo.
