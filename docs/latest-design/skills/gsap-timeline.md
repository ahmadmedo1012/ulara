# gsap-timeline — applied

Scope: sequenced motion (intro gate, sheet exit).
Method: the skill's timeline model (position parameters, labels, `timeScale`, reverse).

Findings
1. The only sequences are the page-load intro (`lib/motion/introGate.ts`) and the sheet exit
   (`sheetExit.ts`), both driven by the shared conductor with real timestamps — the timeline model
   without the library.
2. Reverse-on-interrupt exists (`sheetExit` reads the live transform), which is the timeline
   `.reverse()` contract.
3. No GSAP install (see gsap-core row) — the sequence is CSS keyframes + one rAF clock.

Status: method mapped onto the shipped conductor; no install.
