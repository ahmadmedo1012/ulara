# Phase 7 independent evidence register

**Baseline source:** `119a5562f43b86d83295336f1a1cea1949ddcd88`

**Baseline product:** `2ca7d1233b701a0668b4992022c09cbea14cb198` (deployed `buildId 2ca7d1233b70`). The source/product diff for this checkpoint is two Teacher tests only. Date: 2026-12-21, Africa/Tripoli.

| Register | Use |
|---|---|
| [Web routes](web-routes.tsv) | One row per unique path pattern, including aliases and source guards. Includes all authoritative inventory rows and the resolved source additions below. |
| [Native routes](native-routes.tsv) | All 134 Expo file routes. The displayed group segments are Expo file group notation, not URL literals. The [lane F source crosswalk](native-source-crosswalk.tsv) maps direct web path matches for 119 routes (not feature equivalence); 107 were named by historical capture lists only. The 20 institution routes need separate Admin/registrar, Quality and Owner runtime evidence, not just historical Owner coverage. No iOS/Android runtime pass is inferred from source, Jest, web, bundle/export, or a screenshot from another build. |
| [Wave 0 hosted Teacher keyboard](wave-0-keyboard.md) | Exact hosted asset proof with fixture transport, prior exact-run controls and caveats. |
| [Public baseline](public-baseline.md) | Paired comparison, accessibility/performance, known evidence gaps. |
| [Public follow-up](public-follow-up.md) | Settled reference replaces loader frames; matched initial coverage, stepped Axe and normal-motion keyboard samples. |
| [Defects and open checks](backlog.md) | Ranked items with scope, evidence, release condition and next owner. |

`docs/INVENTORY.md` reports 138 web pages, 9 redirects, 134 mobile routes, 49 backend mounts and 386 registrations. The web AST at the pinned source yields 159 unique path patterns: 148 pages and 11 redirects. The inventory regex misses 12 wrapped public pages, and counts two `ParamRedirect` routes as pages. Rows marked `App.tsx supplement` or `App.tsx (alias)` cover the discrepancy without editing the generator. Backend counts are the inventory's registration counts, not independent endpoint execution. The source role router, feature parity ledger and backend permissions remain authoritative over checklist headings. For example, Vision and Competitions require authentication, and Training is student-guarded; registrar is an institutional job position, not a sixth signed-in platform role. The six browser lanes are Public plus Student, Teacher, Admin/registrar, Quality and Owner.

## Evidence contract

`p7g-{environment}-{role}-{route}-{viewport}-{theme}-{state}`. Each testing row must cite source/build, renderer, motion mode, state, outcome and artifact ID. Track `live` (public, read-only), `hosted-fixture` (real hosted assets, substituted API), `seed` (disposable database and actual app/backend), `sim` (deliberate synthetic response or condition), `ref` (sole reference, Terminal Industries), and `android`/`ios` (actual native runtime) separately. For account or tenant proof, use only authorized synthetic seed identities and seeded test records; never real production identities. No usernames, tokens, screenshots of private data, or browser trace payloads belong in this register. Raw approved evidence stays private and is matched by ID.

| Web profile | Width × height |
|---|---|
| Compact phones | 320×740, 360×800, 375×812, 390×844, 414×896, 430×932 |
| Tablet | 768×1024, 820×1180 |
| Desktop | 1024×768, 1280×800, 1440×900, 1920×1080 |

375 and 414 are responsive additions; their heights are harness choices. Capture light and dark where supported; reference has one recorded site default. Initial, mid and full-page represent distinct states. Record keyboard, focus-visible, reduced motion, controls (nav/modal/tab/accordion), and loading/empty/error/offline/partial when the route has those states. Preserve separate measurement rows for each browser/device/locale. N/A requires a reason; one green cell never clears its unexecuted siblings.

`pending-*` = not tested; `gated-pending` = source guard known, authorized seeded coverage is not yet proven; `captured-partial` = some applicable cells only; `fixture-partial` = visible behavior with fixture transport only. A denied route with the expected guard is not a rendered-route pass. Do not turn a missing fixture, boot error, generic fallback, or redirect into success. Version drift or failure to initialize the target drawer/route makes any dependent check inconclusive, not red or green.
