# hallmark — applied

Scope: whole UI copy + visual tells (landing, auth, shell).
Method run: hallmark's anti-AI-slop review — the five template tells + the copy tells.

Findings
1. ALL-CAPS eyebrows: 10 `text-transform: uppercase` uses, all in Latin-only chrome
   (kickers over Latin labels); Arabic headings never track or capitalise (the repo's own
   r148 law). The tell does not survive translation — no change.
2. Middle-dot meta strings and "WORD — fragment" labels: used only where the content really
   is a set (dates · place · count). No decorative use found in the sampled layouts.
3. Copy: r374 voice law already bans game-speak, star/reward metaphors and hype — stricter
   than hallmark's copy register. Satisfied.
4. Cards: one radius family (22px) with hierarchy carried by elevation tokens
   (`--shadow-card` / `-h` / `--shadow-modal`), not a single uniform shadow. Satisfied.

Status: applied as review; no lawful change (all four checks pass, evidence above).
