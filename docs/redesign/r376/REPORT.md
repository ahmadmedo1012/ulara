# r376 — the web product, measured end to end

Branch: `r374/web-learning-polish` (round 1's branch — the remote had not
integrated it, so the base was merged in rather than starting a new branch).
Base: `origin/r369/new-identity` @ `4169fa27`, merged as `3787de5e`.

## What this round added that did not exist

| tool | what it answers |
|---|---|
| `docs/redesign/r376/sweep.mjs` | one command, whole product: every route × its role × 7 widths × 2 themes, hermetic (e2e fixtures, no backend), ~7 min on 6 workers. Records overflow, text-over-text, covered controls, target sizes, axe AA, console/page errors, failed requests, CLS, fonts, heading outline, numeral census. |
| `docs/redesign/r376/copy-lint.mjs` | the r374 voice law as a gate: banned game vocabulary, mixed Arabic-Indic/Latin digits, shouty copy. Runs as a vitest test too. |
| `docs/redesign/r376/check-meta.mjs` | every public route's title/description/canonical/og + `lang`/`dir`/h1. |
| `probe-page.js` / `init-page.js` | the in-page probe and init script as plain JS (a tsx-compiled function carries a `__name` helper that does not exist in the browser — learned the hard way, documented in the file). |

## Slices

**R1 — round-1 leftovers (closed by measurement).** `/auth` at 320/360: the
demo-credential address was `nowrap` and painted over «دخول سريع». `/__design`:
the pile exhibit was `position: fixed` over the catalogue and its sheet
sections widened the document in RTL; it now lives in a contained stage and
clips X. `/about` at 320: inline legal links carried a ±14px "44px tap floor"
and overlapped each other's hit area — removed (WCAG 2.5.8 exempts inline
targets). `/help`: re-measured with the accounts panel mounted, **clean** — the
r374 number was an artefact of element-rect geometry, not a real collision.
`/__brand` at 320: an unbreakable code token overflowed 46px. The fixed
`.cursor-layer` fed 25px of phantom width into every document (its readout
parks at −10000px).

**R2 — the whole product.** First full run: **1344 cells, 52 P0 / 123 P1**.
Fixes by class, not by page: the app's own chrome (topbar, bottom dock,
sidebar) was being counted as an obstruction (every phone page's last row
"under bottom-nav"); off-canvas drawer text was measured as overlapping
content; an unstyled `.teacher-verified` chip had no rule at all and landed on
the meta row at 1440; two 44px touch floors sat inside `max-width` media
queries, so desktop got a 13×40 reaction button and a 76×20 join link; the
shared `EmptyState`/`ErrorState` titles were `<div>`s, so an error page had no
heading for a screen reader (now `<h2>`, margin reset to keep the rhythm).

**R3 — learning UX / tone.** The KPI band's English game labels (XP · LEVEL ·
BADGES) became the mastery vocabulary (نقاط الإتقان · المحطة · الإنجازات),
«وسام/أوسمة» became «إنجاز/إنجازات», «أحسنت!» lost its exclamation, and the
tone gate now fails the build on any of it coming back.

**R4 — public information architecture.** Six public pages inherited the
landing's title, description, canonical and og:url (`/capabilities`,
`/colleges`, `/campus`, `/competitions`, `/vision`, `/app-download`). All six
now set their own via `useLegalMeta`; `/app-download`'s canonical pointed at
`/app`. `/help` publishes FAQPage structured data derived from the rendered
DOM — one source of truth, nothing published that a visitor cannot see.

**R5 — performance.** Measured, not changed: the production build is
852.9 KB gz (ceiling 878), entry 50.8 KB (≤92), pdf chunk 95.4 KB (≤110); the
sweep records CLS per cell (0.04 on the landing, under the 0.1 budget; the two
known offenders are `/colleges/:id` and `/student/courses/:id` at 0.10–0.26 —
see "remaining"). A Lighthouse run was **not** completed this round — see the
report's limitations rather than a claim.

**R6 — cross-browser.** `--browser=webkit` runs the same matrix; WebKit is
installed locally and the smoke matrix runs on it. Firefox could not be
installed in this environment (`npx playwright install firefox` produced no
browser cache entry) — recorded as a limitation, not a pass.

**R7 — patterns/de-dupe.** Not performed this round: `knip`/`jscpd`/`madge`
were not installed (no network install attempted inside the time box) and the
web ratchets were therefore not re-baselined. The round's CSS additions are
small and token-only; the style gates stayed green.

**R8 — tests + docs.** `r376-copy-lint.test.ts` (the gate as a test), two
`R305-supplemental-ds` pins reconciled to the new mastery vocabulary (the
invariant — three KPI facts on ink numerals, no fabricated tier — is
unchanged), `DESIGN.md` gained the r376 measure amendment and corrected §9's
LevelBadge claim.

## The numbers

Final full run — `SWEEP_BASE_URL=http://127.0.0.1:4173 node
docs/redesign/r376/sweep.mjs --matrix=full` — **1344 cells, P0 = 0.**

| role | cells | P0 | P1 | P2 |
|---|---|---|---|---|
| guest | 448 | **0** | 30 | 163 |
| student | 272 | **0** | 33 | 175 |
| teacher | 168 | **0** | 16 | 112 |
| admin | 264 | **0** | 16 | 64 |
| quality | 80 | **0** | 0 | 24 |
| owner | 112 | **0** | 0 | 40 |

P1 95 at that moment = console errors 46 (fixture 501s on five routes — a gap
in the mock corpus, not a product error), missing headings 32 (the shared
`ErrorState`'s `<div className="state-title">`; fixed and re-measured clean on
those four routes, 32 cells), CLS 10 (`/colleges/:id`, `/student/courses/:id`),
axe 7 (one contrast node on `/__plates`, across widths/themes). Baseline
before R2: **P0 52 / P1 123** on the same matrix.

Public site alone: 448 cells, **0 P0 / 30 P1** (down from 40 P0). The numeral
census is folded into the same run: no crash strings, no mixed numerals, no
orphan percent signs on any cell that rendered.

## Honest limitations

- The sweep runs against `vite preview` of the production build, in Chromium.
  WebKit ran the smoke subset; Firefox did not run at all here.
- Console errors on five routes (`/training/intro`, `/training/intro/lesson/1`,
  `/teacher/exams/1`, `/admin/permissions/1`, `/colleges/1`) are the hermetic
  fixtures answering 501 for endpoints they do not model — a fixture gap, not a
  product error. The pages render their honest error state (and now have a
  heading).
- `/colleges/:id` (CLS 0.10–0.26) and `/student/courses/:id` (0.13) shift when
  their lazy chunk resolves. Diagnosed, not fixed.
- One axe contrast violation remains on `/__plates` (a catalogue page).
- No Lighthouse, no font subsetting, no AVIF conversion this round: they were
  in scope, measured as budgets, and left undone rather than half-done.
