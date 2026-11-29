# r371 — MOBILE SPECIALIST · LOG

One short entry per part: what changed → gates → commit. Round docs:
`docs/mobile.md` (Arabic platform doc) · `apps/mobile/docs/CONTRACTS.md`
(hard rules) · `apps/mobile/README.md` (recipes).

Branch: `r371/mobile-app` (cut from `origin/r369/new-identity` @ d91604c4).

## 01 — the fast lane, locally

**Problem.** `mobile.yml` triggers on `main` push / PR / dispatch only. On a
working branch (`r369/…`, `r371/…`) the Lane A job never runs, so a red
typecheck, a broken export or a bundle-budget breach is invisible until
after merge. Measured on the cut: `npm run typecheck` failed on two modules
(`@expo-google-fonts/baloo-bhaijaan-2`, `expo-audio`) because the local
`node_modules` predated the r369 dependency changes — nobody had run the
mobile gates on this tree.

**Fix.** `apps/mobile/scripts/fast-lane.sh` = the `mobile-gates` job, step
for step (typecheck · `expo lint --max-warnings 999` · contract-check ·
tokens:check + app-icon/splash byte checks · `api:types` regen + git diff ·
`npm test -- --ci` · `expo export` android+ios · the 8 MB/platform budget
with the same per-platform chunk measurement). One PASS/FAIL line per gate,
full log per gate in `/tmp/fast-lane-<gate>.log`, non-zero exit only when a
gate failed. `--tests` runs jest alone.

**Two local-vs-CI traps it now encodes** (both measured here):
- `expo lint` runs eslint with `--cache=true --cache-location=.expo/cache/eslint`.
  A cache written while `node_modules` was mid-install replays stale
  `import/no-unresolved` errors forever (7 phantom errors on
  `src/design/fonts.ts` — same file lints clean alone). The script clears
  that cache first; a CI runner is always cold.
- The workflow sums `_expo/static/js/<platform>/*`: an export racing a
  second export into the same directory doubles the measurement
  (14.95 MB seen = two .hbc chunks). Sequential runs, fresh dirs.

**Measured (clean tree, deps reinstalled with `npm ci`):**
typecheck PASS · lint 0 errors / 73 warnings · contract-check PASS ·
tokens:check PASS · api-types no drift · jest 59 suites / 1550 tests PASS ·
export android PASS · export ios PASS · **bundle android 7.50 MB / 8.00 ·
ios 7.50 MB / 8.00** (7.87 MB decimal, 94 % of the budget — see item 14).

**One flake seen, and why it is not the gate's:** in 5 full jest runs, 1 failed
(`bulk-import` "Test suite failed to run" — a timing animation re-entered
after the module registry reset, `Easing.default` undefined). The red run
overlapped a concurrent `expo export` on this 2-CPU box; jest alone is
3/3 green (1550/1550 each) and the lane's own run is green. Logged, not
papered over: the render net mounts 112 routes with real RN animated
timers, so it is load-sensitive. Do not run the lane beside a second
export/build on this machine.

## drift found while reading the identity docs (evidence, not opinion)

`shared/design-tokens.json` is the r369 canon (cream `#FBF6EC` · indigo
`#1E1A3C` · amber `#F29A1F` · soft radius ladder), and
`apps/mobile/src/design/tokens.generated.ts` MATCHES it (`accent:
#1E1A3C`, `gold: #F29A1F`, `radius.xs 8 … 3xl 36`). The drift is around
the tokens:

| where | says | truth |
|---|---|---|
| `docs/mobile.md` §1 | «ورق/حبر/أزرق ملكي … `accent` = `#2540D9`» | the r369 warm canon; royal survives only as info/link |
| `docs/mobile.md` §3 | «الإشارة = الأزرق الملكي `#2540D9`» | `accent = #1E1A3C`, amber is the reward signal |
| `apps/mobile/app.config.ts` | `primaryColor` + notification `color` = `#2540D9` | canon indigo `#1E1A3C` |
| `src/design/tokens.ts` header | «radius 0, one royal signal» | soft radius ladder, indigo accent + amber signal |
| `src/design/semantic.ts` comments | «THE royal — light #2540D9» | values already come from `ds` (indigo); comments lag |
| `apps/mobile/docs/CONTRACTS.md` rule 12 | «radius 0 / no shadows» | r369 radius ladder is canon; no-shadow + no-gradient still binds |

Fixed in part 02 (config + docs + comments only — the tokens themselves
need no change). NOT touched, logged for the brand lane: the r359 art
grammar (`scripts/art/build-native.mjs` PALETTE + `check-art-colors.sh`
allow-list, web `illustrations.css --r359-*`) still paints the retired
graphite/royal world and the gate's allow-list forbids the r369 palette —
re-keying it is a web+art change with its own gate, out of the mobile seat.
## 02 — the identity drift, closed

**Changed (no visual redesign, no token change — the tokens were already
right):**
- `apps/mobile/app.config.ts`: `primaryColor` `#2540D9` → `#1E1A3C`; the
  `expo-notifications` Android tint `#2540D9` → `#1E1A3C`. Both are the
  generated `brand.primary` (shared JSON), i.e. the launcher tint and the
  notification glyph now paint the canon indigo instead of a colour the
  design system retired to "info/link only".
- `docs/mobile.md` §1 + §3: the identity paragraph and the semantic-layer
  row now state the r369 canon (cream/indigo/one amber signal, the radius
  ladder, royal = info/link only) — the old text told the next engineer
  the accent is royal blue, which is exactly how the drift spread.
- `apps/mobile/src/design/tokens.ts` header + `semantic.ts` seat comments:
  same re-key (`radius 0`/`one royal signal`/`text-safe = #2540D9` → the
  indigo/amber/soft-ladder truth the values already carried).
- `apps/mobile/docs/CONTRACTS.md` rule 12: "Radius 0" → "the r369 radius
  ladder" (xs 8 … 3xl 36, from the generated tokens, never a raw number),
  keeping "no shadows, no gradients" binding. The old rule contradicted
  the tokens the app has shipped since r369 and would have been cited to
  un-round cards in a review.

**Gates**: `tokens:check` PASS (generated files untouched — the source
already carried these values) · fast lane green (typecheck · lint 0 errors ·
jest 1550/1550 · both exports · bundle 7.51/7.50 of 8.00 MB) · no test
asserted the retired hexes (`Logo.test.tsx` asserts fills do NOT contain
`#2540D9` — still true).
## 03 — the one date door, enforced (a real Intl leak)

**Found by audit** (`grep -rn 'toLocaleString|Intl.NumberFormat|toLocaleDateString'`):
`src/features/governance/components.tsx` `auditDayLabel()` formatted older
audit days with a RAW `d.toLocaleDateString("ar-LY", …)`. That is the exact
call class `src/lib/format.ts` was built to contain: on Hermes it can throw
(R326's white-screen) and, when it does not, `ar-LY` defaults to
Arabic-Indic digits — so the audit log would print ٢٠٢٦ while every other
date in the app prints 2026 (CONTRACTS: dates via `fullDate/dateTime`,
Latin digits by default).

**Fix.** `return fullDate(iso)` — the guarded, cached, fallback-chained
formatter (ar-LY-u-nu-latn → ar → en-US) with digit normalization.
**Guard.** two cases in `components.test.tsx`: today/أمس stay words, older
days are formatted and contain NO ٠-٩; null/invalid → «بدون تاريخ».
Re-audited: that was the only raw Intl call in `src`+`app` (the single
sanctioned one lives in `lib/format.ts`).

**Gates**: fast lane PASS (jest 1552/1552 — +2 new cases · bundle 7.51/7.50).

## 04 — contrast audit (the palette, measured not asserted)
**Instrument.** `src/design/contrast.test.ts` computes WCAG 2.1 relative
luminance from the GENERATED tokens (the same values the app paints) and
asserts the pairs the UI actually renders — text tiers on bg/surface/
surfaceHover, label ink on accent/primary/hover fills, **chip text on every
status tint** (light rides `deep`, dark rides `ink` — the Badge contract,
which `surfaces.tsx` already honoured with a comment but nothing enforced),
danger-on-red, and the icon tier's 3:1 floor. Mutation-checked: setting
`textMuted` to the retired `#A99B82` turns it red in 4 ms.

**One honest near-miss pinned, not hidden:** canon gold ink `#A8620A` is
4.75:1 on a card (`surface`) but **4.41:1 on the cream ground** — the
shared JSON's comment claims "4.6:1 on paper". Gold text in the app is
painted on cards; on paper it is an icon/fill tier (Stars/Medals). The suite
asserts the card pair at AA and records the paper number (>4.2, documented)
rather than pretending it passes.
## 05 — the authed poisoned net (a gap in the crash coverage, closed)

**Measured gap.** `poisoned-net` walks all 112 routes with the session
SIGNED OUT, so authed branches never fetch → never fail → never render an
error state. `role-session` covers those branches but only for the five role
HOMES. Result: ~107 screens had never rendered with a session *and* a broken
API — the exact class of the owner's post-login white screen.

**Added** `src/test/authed-net.test.tsx`: 133 routes × {500, empty-list} =
**266 cases**, each mounted with a signed-in session whose role matches the
route's URL group (`teacher/` → TEACHER … default STUDENT), then asserted:
no throw, and **no machine text in the tree** (`undefined`, `NaN`,
`[object Object]`, `Cannot read propert…`, `TypeError`, `INTERNAL ERROR`,
a `5xx:` code). 266/266 green on the current tree — the screens are
better than their coverage was.

**Second finding — the jest flake is a real leak.** The intermittent
"Cannot read properties of undefined (reading 'default') at easeInOut /
Test suite failed to run" was reproduced in the full suite (2 of 7 runs),
and the mechanism is now known: the worklets jest mock implements
`requestAnimationFrame` as `setTimeout(cb, 0)`
(`react-native-worklets/src/runLoop/uiRuntime/mockedRequestAnimationFrame`),
so a frame queued by an unmounting screen fires **after** owl jest tears the
file down, re-entering a reset module registry where RN's `Easing` has no
default. Fix in `src/test/setup.ts` (test-only, zero product code): the
frame scheduler is wrapped and every outstanding frame is cleared in a
global `afterEach` (runs after RTL's auto-cleanup, so unmount-queued frames
are caught). Verified **3/3 full runs green, 1830/1830 tests, exit 0**.

**Wart, logged not hidden:** run ALONE the authed net does not exit —
`--detectOpenHandles` reports nothing; bisected to the
`student/(tabs)/dashboard` cases (student/ · (tabs)/ · dashboard; every
other group exits clean). The gate runs all suites and exits in ~11 s.
`--forceExit` was NOT added (that would hide the next real leak).

**Gates**: fast lane PASS · jest 1830/1830 · bundle 7.51/7.50 MB.
## 06 — the phone layer, measured at 390×844 (the tiny-type decision)

**Instrument** (throwaway Playwright over the real `frontend/dist`, iPhone 13
device profile, 390×844): per route — computed font-size of every element
with its own text, every interactive element's rect vs 44px, horizontal
overflow, LCP.

**Before → after** (`/`, `/login`, `/colleges`):

| metric | before | after |
|---|---|---|
| text nodes < 10px on /colleges | 10 (min **5.45px**) | **6**, all Latin drafting spec cells at 9.5px |
| card head «بيانات العرض» | 6.55px | **12.5px** |
| card rows (the slab's only content) | 5.95px | **12px** |
| plan title | 10.4px | 12px |
| tap targets < 44px (all three routes) | 0 | 0 |
| horizontal page scroll | 390 = vw | 390 = vw |

**Cause**: the root is fluid (`html { font-size: 2.5445vw }` under 768px →
9.92px at 390), so the 0.55–0.66rem drafting meta that reads as ghosted spec
on a desk resolves to 5.5–6.5px on a phone — the numbers above are computed
styles, not guesses. **Decision**: the card head/rows are content, not
decoration → a real floor; the SCALE/DATE/REV spec cells stay textured
(9.5px) but stop being specks. Desktop bands untouched (`max(rem, px)`
only bites under the fluid root). `frontend/src/styles/landing/art-v2.css`,
5 declarations in one `@media (max-width: 767px)` block, existing
selectors only → **zero new selectors**, so the css-coverage gate's dead-
candidate set cannot grow.

**Gates**: stylelint 0 errors/73 warnings · `check-raw-css.sh --strict` PASS
(type/radius/spacing every literal documented) · css-counts unchanged
(61 important/55 z/24 hex — my block adds none) · bundle **858.9 KB gz**
(ceiling 878, entry 50.0 ≤ 92, pdf 95.7 ≤ 110) · `r312-guest-reveal` e2e
4/4 (the colleges sweep still settles) · `npm run build -w frontend` green.
RESIDUAL: `gate:css-coverage` hardcodes `/home/z/ulara-lab`; ran it with
`CSS_COVERAGE_FULL` and no dev server → it needs `dev:web` on :5173, so the
sweep itself was not run locally (CI's design-gates job owns it; this change
adds no selector).
## 07 — offline is no longer a dead end (the PWA shell cache)

**Measured (Playwright, production build, 390×844, `context.setOffline(true)`):**
the pilot SW answered EVERY offline navigation with `offline.html`. The card's
own copy promises «الصفحات التي زرتها للتوّ قد تعمل من الذاكرة المؤقتة» — a
promise the worker did not keep, because navigations were network-first with
only the card as fallback.

**Decided**: cache the **shell** (`index.html` — the SPA document, which holds
no student data; `/api/**` is still never intercepted, so no answer can go
stale). One entry, `ulara-shell-<VERSION>`, refreshed by every online
navigation and seeded at install so the very first offline boot works too.

**Before → after (offline, same session warm):**

| route | before | after |
|---|---|---|
| `/login` | offline card | **the real login form** («مرحبا بعودتك») |
| `/colleges` (never visited) | offline card | honest «انقطع الاتصال بالشبكة» section surface |
| `/` | offline card | the app boots; lazy sections state their offline need |

**Second finding, fixed in the same pass**: that `/colleges` case first crashed
into «حدث خطأ غير متوقّع — تعطّل عرض هذه الصفحة بسبب خلل غير متوقّع» (measured),
because Vite fails a CSS chunk before the JS one and throws «Unable to preload
CSS for …» — a phrasing `isChunkLoadError` did not know, so a plain network
miss was reported as a broken app. The detector now knows it (exported + unit-
tested; the generic copy is a lie we no longer tell offline users).

**Gates**: `r327-pwa-sw` 10/10 (contract re-pinned: network-first, shell →
card, API untouched, shell stores `text/html` only) · `ErrorBoundary` 8/8 ·
`npm run build -w frontend` green · bundle within ceilings.
## 08 — timers that outlived their screen

Static sweep of `apps/mobile` (32 `setTimeout` sites, 1 `TODO`, 1 console call):
two were not owned by the screen.

1. `src/features/ai/Markdown.tsx` — the code-copy badge armed a fresh 1.5 s
   timer on every tap (the first then cleared the badge early on the second
   tap) and never cleared it on unmount. Now one ref, cleared on re-arm and
   on unmount (same class as the r371 frame leak).
2. `app/auth/reset-password.tsx` — the success screen's auto-return ran
   `setTimeout(() => router.replace('/auth/login'), 2600)` with no owner: a
   back press inside that window was overridden by a redirect from a screen
   the reader had already left. The timer now lives in a ref cleared on
   unmount.

**Guard**: `src/test/markdown-copy-timer.test.tsx` — behavioural, not a timer
count: tap, 600 ms later tap again, then the badge must still be «تم النسخ»
at t=1600 (a stacked timer would have cleared it) and «نسخ الكود» at t=2200.
Mutation-checked: deleting the `clearTimeout` re-arm line turns it red.
Also pins that unmounting with a pending reset leaves nothing to fire.

**Gates**: fast lane PASS · jest 1832/1832 · typecheck/lint/contract/tokens/
api-types/export/budget all green.
## 09 — the label net (TalkBack half of the a11y pass)

Probe first, gate second. A throwaway walk of all 133 routes measured the
rendered tree for interactive nodes (button / link / switch / accessible
pressable) that carry neither an `accessibilityLabel` nor real text inside:
**0 offenders** — the DS components pass their labels through. So there was
nothing to fix, and the value is the guard: `src/test/a11y-labels.test.tsx`
keeps every future screen honest.

* **Cost**: 133 route renders, 2.4 s (the probe's 19 s was its own
  `console.log` serialisation, not rendering).
* **Mutation-checked**: dropping `accessibilityLabel` from `IconButton`
  turns 2 icon-only screens red (student/ai, teacher/ai). Dropping a label
  from a row that still renders its title stays green — correct, the text is
  the name.
* **Residual** (device/OS scope, not measurable here): focus order, the
  announcement order inside a screen, and the TalkBack voice itself.

**Gates**: fast lane PASS · jest 1965/1965 (63 suites, 12.5 s) · typecheck/
lint/contract/tokens/api-types/export/budget green.
## 10 — the install/offline surfaces speak the r369 canon (the web half)

Item 07 made the offline *behaviour* real (the SW shell). But the offline
**page** itself still wore the retired royal/paper plate (`#F2F1EC` /
`#282828` / royal accent / radius 0), the manifest announced the old ground,
and iOS standalone opened in Safari with its chrome — three identity leaks
exactly where a phone is most alone (installing, offline).

* `public/offline.html` — rebuilt on the r369 canon: cream `--bg #FBF6EC`,
  indigo ink `#1E1A3C`, 18px `--r-lg` card, both themes via the real token
  pair, Readex Pro (system fallback — fonts may not be cached), viewport-fit
  + theme-color metas. Captured at 390×844 light+dark and verified.
* `manifest.webmanifest` — `theme_color`/`background_color` → `#FBF6EC`.
* `index.html` — the iOS standalone trio (`apple-mobile-web-app-capable`,
  `-title`, status-bar default) so a home-screen icon opens full-screen.
* Guard: `tests/unit/r371-pwa-identity.test.ts` (manifest ground = the first
  frame's cream; the offline plate's ground/ink/radius; the standalone trio).
  The two stale pins (`r327-pwa-sw`, `legal-pages`) re-keyed in the same
  change with comments — assertions kept, subjects moved.

**Gates**: typecheck (both sides + tests) 0 · build ✓ · bundle 859.0 KB gz
(≤ 878) · tokens:check · colors --strict · motion · icons · csp-hash ·
raw-css --strict · stylelint 0 errors · vitest 101/101 on the touched files.
## 11 — repo health: the two deferred debt rows that CI could carry (TD-06, TD-03)

The full-suite proof ran first (nothing sits on a red base): **frontend
3026/3026 (248 files) · backend 2312 passed | 19 skipped · EXIT=0** on this
exact tree; size gate GREEN (docs/ 99.3 MB ≤ 110 MB, rule 3 +917 KB ≤ 5 MB).

* **TD-06 (closed)** — the repo had no automated secret scanner. A `secrets`
  job in `ci.yml` (before lint): gitleaks-action **v2.3.9 pinned by SHA**
  `ff98106e4c7b2bc287b24eaf42907196329070c7` (resolved from the tag via the
  GitHub API — never a floating major), `fetch-depth: 0` so the FULL history
  is scanned, least-privilege token (report-only; any finding still fails
  the job). 11 jobs → 12.
* **TD-03 (closed)** — the dead-code ratchet is counts, not identities.
  `scripts/deadcode/check.sh` now honours `DEADCODE_KEEP_DIR` (copies the
  raw knip + dependency-cruiser JSON inventories before the tempdir trap
  cleans up; default behaviour unchanged), and `deadcode.yml`'s SAME run
  sets it and uploads `deadcode-inventories` (artifact, `if: always()`).
  Every number in `baseline.json` is now enumerable without re-running
  the tools. jscpd stays the stdout count the ratchet reads — its reporter
  config was not silently re-plumbed.

Both rows in `TECH_DEBT.md` updated in the same change (closed, with the
mechanism recorded). Both workflows re-parsed (yaml.safe_load) —
`ci.yml` jobs: zero-trace, secrets, lint, … · `deadcode.yml` 6 steps.

**Gates**: full suite green (above) · workflows parse OK · check.sh
`bash -n` clean + the keep-copy logic smoke-tested.
## 12 — the landing's LCP loses its second round-trip

The r370 instrument's finding still stood ("an LCP element that paints
before hydration is the single biggest landing perf win"). Measured fresh
on this tree (`tools/probes/lcp-elem-probe.mjs`, committed): the LCP
element is the hero lead `P.w369-lead`, and the cause was NOT the reveal
engine — the landing page itself rode a lazy boundary, so after the entry
executed the browser still paid one full dependency round-trip for a
1.8KB chunk (throttled: LCP ~600ms after DCL; requests 20).

* Fix: `LandingPage` imported eagerly in `App.tsx` (+1.8KB gz entry —
  50.0 → 50.5 of the 92 ceiling; the chunk disappears from the request
  graph). Its CSS already rode the entry graph, so nothing else moved.
* Measured (slow4G + 4× CPU, 390×844, 5 cold runs, browser's own
  PerformanceObserver): LCP **1964 → 1844 ms** median, requests **20 →
  13**; unthrottled LCP **132 ms**. /auth unchanged (2148 ms — its slower
  DCL is its own eager graph, untouched).
* The lazy-boundary contract comment in App.tsx updated in place.

**Gates**: tsc 0 · build ✓ · bundle 857.9 KB gz (≤ 878, entry 50.5 ≤ 92) ·
App-routes + landing-funnel 31/31.
## 13 — the enrolment write joins the Idempotency-Key contract (the r370 tail)

r370 mounted the middleware on the two submission writes and named the
rest with reasons. This closes the last *repairable* one and records why
the other is not a defect:

* **`POST /enrollments`** — an admin retry after a lost 201 answered
  CONFLICT (`@@unique([studentId, offeringId])` → P2002) while the
  enrolment existed. Now behind `idempotencyMiddleware()` before the role
  gate: with a key the replay returns the first response verbatim, without
  a header the behaviour is byte-identical.
* **`POST /exams/templates/:id/start`** — deliberately NOT mounted: its
  transaction RESUMES a live attempt (same attemptId on retry), so a
  network retry is already safe by construction. Recorded in the route
  comment; no header contract needed.

Guard: a source pin in `resilience-r370.test.ts` (the established style)
asserts the mount ordering (`idempotencyMiddleware()` before
`requireRole(ADMIN, OWNER)`) — 12/12.

**Gates**: backend tsc 0 · resilience suite 12/12.
## 14 — the dead public bytes go (TD-04) + the scripts tree gets its index (TD-07)

* **TD-04 (closed)** — `product-media.ts` + CampusPages consume exactly 4
  capture ids; the 8 role-plate webp (teacher/admin/owner/quality ×
  720/1280) had zero consumers. Deleted, their `manifest.json` product
  rows pruned (8 → 4), and `render-plates.mjs`'s `LADDER_IDS` aligned so
  a regeneration can never resurrect dead bytes (`--check` stays honest).
  Baseline untouched: the CI-equivalent capture (vite preview + mock
  transport + `AUDIT_BASELINE_SLICE=1`) ran fresh and **drift is clean
  across 72 captures**. (Method note: my first capture used the config's
  dev-server fallback + the full 618-cell sweep — its 7.28 MB DEV-mode
  transfer is an instrument artifact, not a tree fact; the CI-parity run
  is the verdict.)
* **TD-07 (closed)** — `scripts/README.md` gains "the rest of the tree":
  operational/lifecycle, generators, instruments, data & fixtures — one
  row per script with its invoker, plus the closing rule: a script absent
  from both tables is a deletion candidate.
* **TD-09 (recorded closed by earlier rounds)** — `npm run lint` measured
  clean (0/0) and r180's create-once seed re-architecture is the documented
  production-guard replacement.

**Gates**: tsc 0 · fresh audit capture PASS (1.4 m) · drift clean (72) ·
full-suite green earlier on the same tree.
## 15 — the debt ledger tells the truth (TD-02, TD-08 recorded closed)

Both rows were resolved by the merged r370 rounds, not by this session's
code: TD-02 = the consumers were WIRE via `import.meta.glob` + knip's
declared entry (the honest unused-file count is 1, `paperStatus.ts`,
deleted) — recorded with the measured baseline (1/18/215/242/0).
TD-08 = zod 4.6.7 + react-router 7.18.7 + axios gone, `npm audit
--omit=dev` = **0 findings** on both workspaces (measured today), full
suite green on the same tree. Recorded closed with the mechanism, never
silently.

Post-change sanity: guest e2e slice (marquee direction + guest-landing)
**4/4 passed**.
