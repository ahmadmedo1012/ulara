# ROUND0c — Family Baselines (reviewer B, round r395)

Pre-baseline evidence for the four remaining role families + the institutional
workspace, captured with the same instrument quality as the student round 0:
hermetic fixtures (`frontend/tests/e2e/fixtures/{mock-transport,api-fixtures}.ts`
bundles rebuilt from `wip/r395-B` @ `origin/design/r395-product-surfaces`),
`vite preview` of the real production build, port 5313 (the "53B1" slot — vite
needs a decimal port), settled captures (warmup 4s + 2.6s settle per route),
desk 1440×900 + phone 390×844, LIGHT + DARK, full-page (viewport grown).
264 shots, 0 console errors across every capture. Inventory:
`/tmp/r395-reviews/round0c/manifest.json`.

Per-family sections: SCORE /10, top-5 ranked gaps, first-screen-is-work-area
verdict, honest-data scan. Rubric (round-0c reshaping of the round-0 rubric —
staff families show honest empty/error states by fixture design, so "empty
state craft" carries more weight than content density):

| axis | weight |
|---|---|
| First screen is a work area (no slogan, real first row) | ×2 |
| Warm-paper/indigo-ink system + ONE amber + royal info-links (light AND dark parity) | ×2 |
| Typography (Baloo Bhaijaan 2 display / Readex Pro body, Arabic line-height) | ×1 |
| Data honesty (no fake zeros, no stub fills, no mock leaks, no game vocabulary) | ×2 |
| Layout integrity RTL/phone (no overlap, no stray h-scroll 280, 44px targets, 22px radii) | ×2 |
| Bidi hygiene (emails/IDs/scores/operators in protected spans) | ×1 |

Shots cited: `round0c/<family>/<vp>-<theme>-<route>.png`. Coverage per section
names the files actually VIEWED (all others captured, manifest holds the rest).

---

## FAMILY 1 — TEACHER (`/teacher/**`, 19 routes × 4 = 76 shots)

Viewed: desktop light+dark dashboard, exams, grades (light+dark), students;
phone light dashboard.

**SCORE: 7.5/10**

Top-5 gaps (ranked):

1. **P1 · bidi break in the grades composer** — `/teacher/grades` desk light:
   the weight hint under «الوزن % من الدرجات» renders «بين 1 و100» as a
   scrambled `100g 1 و…` cluster (the waṣl + range operands reorder across the
   RTL boundary). Same protected-span law as round-0 #42
   (`frontend/src/utils/numbers.ts` bidi()); apply it to composition strings,
   not just emails. Fix direction: route every Arabic string containing digits
   + a range/operator through the bidi helper.
2. **P2 · percent-sign side is inconsistent** — grades stats show `%71.3`
   (percent LEFT of digits) while the roster table shows `92%`-style cells and
   the dashboard shows `78.4%`; phone dashboard stat `%78.4` vs. desk `78.4%`.
   One convention (digits-then-percent in a protected LTR span) everywhere.
3. **P2 · phone dashboard filter chips clip** — `/teacher/dashboard` phone
   light: the events chip row scrolls with «حضور 1» half-cut at the edge; a
   second hidden chip peeks below. Give the chip row a visible scroll affordance
   or let it wrap.
4. **P2 · hero meta row is filler** — desk dashboard hero carries
   «السبت · 5 ديسمبر» under the H1 and an icon chip, but the first actionable
   row (today's lectures) already carries its own context; the meta adds
   nothing a work area needs. Collapse into the page header pattern.
5. **P1→watch · dark parity is structurally sound but paper-warmth is gone** —
   dark dashboard/grades read as indigo-on-near-black with amber accents
   correct, yet the warm-paper tint of light mode has no dark counterpart
   (pure dark greys, no warm cast). Not a violation of the letter; flag for
   the family round to confirm the dark surface tokens carry the warm cast.

First-screen-is-work-area: **PASS** — dashboard opens with real stats + today's
lectures; exams opens with the live question bank; students opens with the
roster table. No slogans anywhere in the family.

Honest-data scan: clean. Fixture data is plausible (128 طلاب, 83.2% حضور, real
Arabic names, CS-201 codes, join code ALGO-2026-S marked «منتهي» honestly). No
stub fills, no fake zeros, no game vocabulary, no mock leaks. The «ذكاء
اصطناعي» nav entries are labeled as tools, not games.

<!-- ledger: appended per family below in LEDGER-B.md -->
