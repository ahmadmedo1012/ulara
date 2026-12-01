# r380 — backend lane ledger (authz · load · integrity · push · contract · mobile)

Lane: `backend/**`, `apps/mobile/**`, backend evidence. Worktree
`/home/rh2011/wt/r380-backend`, branch `r380-backend`, base `07082c2e`.
Production database was **never written**; all load/EXPLAIN/integrity work ran
on a disposable Neon clone (`r380-load-20261130T113919Z`), deleted at the end.

## Landed (newest first)

| # | commit | what | proof |
|---|---|---|---|
| 5 | `bf50b3c0` | Backend lane ledger (this file) | measured numbers + NEXT |
| 4 | `4ac2964e` | Authz suite now passes the **tests** tsconfig; push docs corrected to the real Expo project id | `typecheck:tests` exit 0; 31 contract tests pass; `evidence/push-owner-steps.md` |
| 3 | `65dde11a` | Prisma pool/operation timeouts (`P2024`/`P1008`) → **503 `DB_UNAVAILABLE`** + throttled `DB_TIMEOUT` owner alert; API-contract evidence | 13/13 in `error-handler-prisma.test.ts` (+3); `evidence/api-contract.md` |
| 2 | `2258861b` | Push fan-out/receipt behaviour tests; load + EXPLAIN evidence; data-integrity survey | 10/10 `r380-push-fanout.test.ts`; `evidence/load.md`; `evidence/data-integrity.md` |
| 1 | `f555ac1a` | Behavior-proved authorization matrix + router-derived inventory | 22/22 `r380-authz-matrix.test.ts`; 5/5 `r380-authz-inventory.test.ts`; 4/4 `route-authz.test.ts`; `evidence/authz-matrix.md` |

## 1. Authorization matrix

Instrument: `backend/scripts/authz-matrix.mjs` statically walks
`backend/src/http/routes/*.ts` (45 files) and derives each route's access class
from its guard chain; `--json` emits the machine inventory.

| measure | value |
|---|---:|
| routes parsed | **389** |
| mutation routes | 208 |
| `authenticated` | 144 |
| capability-guarded | 127 |
| `role:ADMIN \| OWNER \| TEACHER` | 38 |
| `role:OWNER` | 29 |
| `role:ADMIN \| OWNER` | 25 |
| `public` | 15 |
| `role:STUDENT` | 6 |
| `role:OWNER \| TEACHER` | 3 |
| `role:ADMIN \| OWNER \| QUALITY` | 2 |

The **only** QUALITY mutation in the matrix is `PATCH /feedback/:id` (pilot
feedback triage) — pinned deliberately and documented in the evidence, not
silently excused. **No authorization defect was found and no guard was
changed.** The behavior suite walks the real `createApp()` with real HS256
tokens and a mocked Prisma boundary, so a widened query fails a test rather
than a review.

## 2. Load and query plans (disposable Neon branch, 0.25 CU)

Branch ready ~3 s; `prisma migrate deploy` 3 s, no pending migrations.
Autocannon from the sandbox (this is *not* the production topology):

| scenario | req | conn | req/s | 2xx | p50 | p95 (p97.5) | p99 |
|---|---:|---:|---:|---:|---:|---:|---:|
| `GET /auth/me` | 300 | 20 | 21.4 | 300 | 754 | 2 170 | 2 240 |
| `GET /me/dashboard` | 150 | 20 | 4.7 | 150 | **3 686** | **7 040** | **7 432** |
| `GET /me/results` | 150 | 20 | 16.7 | 150 | 664 | 2 721 | 2 987 |
| `GET /notifications` | 150 | 20 | 16.7 | 150 | 408 | 5 170 | 5 187 |
| `GET /courses` | 150 | 20 | 18.8 | 150 | 868 | 1 497 | 1 580 |
| `POST /auth/login` | 40 | 10 | 13.3 | 40 | 498 | 1 110 | 1 191 |
| `POST /auth/refresh` | 50 | 10 | 5.6 | 50 | 1 465 | 2 880 | 2 882 |

Zero errors/timeouts/5xx. A bare `SELECT 1` round-trip measured **p50 91 ms /
p95 182 ms** — the latency is network + chatty handlers, not query plans:
**all 22 EXPLAIN (ANALYZE, BUFFERS) plans execute in ≤ 0.27 ms**. The only
sequential scans are tables with ≤ 53 rows (User 34, Membership 10/53,
Notification 18, Course 9, …), so **no index was added** — the planner would
ignore one, and the additive rule requires a measured slow query first.

`/me/dashboard` issues ~10 sequential Prisma calls: the one real lever is
batching, not indexing. Logged as NEXT; a re-run from `fra1` is required before
quoting these as user-visible latencies.

## 3. Data integrity

Zero for every orphan and duplicate class checked:

- Enrollment/Grade/Membership/Profile/Submission/Notification/Device/Session
  foreign keys: **0 orphans**; Grade without a matching Enrollment: **0**;
  cross-tenant enrollments: **0**.
- Duplicate `(userId,institutionId)`, `(studentId,offeringId)`,
  `(offeringId,studentId,kind)`, `expoToken`: **0**.
- Grades null/out-of-range: **0 / 0**; inactive memberships: **0**.
- Demo accounts outside demo tenants: **0**; demo enrollments in real tenants:
  **0**.
- Timezone: `Africa/Tripoli` is **+2 h, no DST** at measurement time; the
  contract is pinned by `tests/modules/dates.test.ts` **10/10**.

One interesting row, proved benign: the owner's `ahmadmedo1012@gmail.com` has a
`Membership.role = TEACHER` in `ulara-demo` while the global `User.role` is
`STUDENT`, and both profiles hang off the same membership. This is the
documented promotion design (profiles survive role changes), and the JWT is
signed from the **global** role (`auth.service.ts:880`), so it grants no API
privilege. The UI's `membershipRole` label can disagree with the capability set
for that one account — a product decision, logged as NEXT.

Also recorded: `_prisma_migrations` holds 58 rows for 57 names (the legacy
`20260523171735_init` row appears twice with the same checksum — baseline
squash artefact). Harmless to schema state; a DBA cleanup, not a migration.

## 4. Push

- Server fan-out, registration/dedupe/unregister, both pruning moments
  (ticket + receipt `DeviceNotRegistered`), receipts (5-min ticker + serverless
  daily twin), category preferences, and deep-link payload: **complete and
  tested** — `r380-push-fanout.test.ts` **10/10**.
- Quiet **hours** (clock window): **not implemented**; category mutes are the
  current control. NEXT.
- Expo project id is **real since r379**
  (`c2576eda-ad39-456e-824d-168a8312b211`, `@rh2011s-team/ulara`);
  `app.config.ts` default, `EXPO_PUBLIC_PUSH_PROJECT_ID` overrides. The stale
  “zero placeholder” claims in `push.tsx`'s docblock and `feature-parity.md`
  were corrected in `4ac2964e`.
- Server gate `PUSH_ENABLED` **defaults to false** (`env.ts:154`);
  `EXPO_ACCESS_TOKEN` is optional. One deliberately invalid token probed the
  live Expo API: HTTP **200** with `status:"error"`,
  `details.error:"DeviceNotRegistered"` — the exact prune branch.
- Production copy has 3 `PushDevice` rows, 0 duplicate tokens, 0 stale >180 d.
- Owner steps (no EAS build/submit/update): upload the Android FCM v1 key (APNs
  once the Apple account exists), set `PUSH_ENABLED=true` +
  `EXPO_ACCESS_TOKEN`, redeploy, then the smoke checklist — full text in
  `evidence/push-owner-steps.md`.

## 5. API contract

- `npm run api:openapi`: **391 operations / 318 paths**, contract snapshot 13;
  regeneration changed only `x-generator.generatedAt` (reverted). Three
  pre-existing duplicate-registration warnings
  (`GET/POST /live/sessions`, `POST /live/sessions/:id/lifecycle`) recorded,
  not “fixed” by deleting a real registration.
- `apps/mobile` `api:types`: **zero drift** (`git status` clean after
  regeneration), so the committed OpenAPI and the generated mobile types agree.
- `apps/mobile` `contract-check`: **217 consumed endpoints, 390 registered
  routes, 0 unmatched**.
- DB-timeout typed error: `P2024`/`P1008` now answer **503 `DB_UNAVAILABLE`**
  (both clients already retry that code with backoff) instead of an opaque 500;
  one throttled `DB_TIMEOUT` warning alert; not retried in `withRetry` (a retry
  storm would deepen saturation). 3 new tests, file at **13/13**.

## 6. Mobile polish

Measured, not asserted:

- `contract-check` 0 unmatched and `api:types` 0 drift (two of the mobile CI
  gates) — run in this round.
- Feature-parity push row + API `buildId` header corrected to measured values
  (real project id; live `515fa16ebc14`); stale push docblock fixed.
- **Not run**: mobile `jest`, `tsc`, `expo lint`, `expo export` — this worktree
  has no `apps/mobile/node_modules` and the round forbids an EAS build. No
  mobile *code* behaviour was changed (comments/docs only), so the risk is
  limited to the next mobile CI run validating the doc edits (docs are not
  typechecked by jest).

## Honest gaps / NEXT

| item | state | next |
|---|---|---|
| Dashboard chatty handler (~10 sequential queries) | measured, not changed | batch independent reads (`Promise.all` / one projection) and re-measure on a branch |
| Load numbers from `fra1` | sandbox→eu-central-1 only | re-run the same instrument from the production region |
| Quiet hours | not implemented | additive schema pair + pure `inQuietHours` + fan-out gate + settings UI |
| `membershipRole` vs global role for the one dual-profile account | product decision | decide whether membership role should label capabilities or be reconciled on promotion |
| 10 notification rows with empty link | seed announcements; clients open the inbox | backfill links if every bell must be tappable |
| Duplicate `init` migration row | harmless ledger artefact | DBA deletes the stale duplicate row |
| OpenAPI duplicate-registration warnings | pre-existing | pick the surviving registration deliberately, then re-generate |
| Push delivery on a real device | owner-blocked (FCM/APNs keys, `PUSH_ENABLED`) | owner checklist in `evidence/push-owner-steps.md` |
| Mobile jest/typecheck/export | not run (no install) | run in mobile CI / after `npm ci` |
| `verify.sh` full gate set | not run (heavy; lead-only by the repo rules) | lead runs before close-out |

## CI receipts (measured, not assumed)

- `f555ac1a` — **Typecheck (src + tests) failed**: the new authz test did not
  satisfy `tsconfig.test.json` (`$transaction` mock typing). Fixed in
  `4ac2964e`; `npm run typecheck:tests -w backend` now exits 0 and the 31
  contract tests still pass.
- `f555ac1a` / `07082c2e` / `50f91864` — **Product sweep (full — TEACHER)
  fails with 14 P1 axe findings**. This is a frontend-lane failure present
  before the backend commits (same conclusion on `50f91864`); not caused or
  fixed here. `07082c2e` also shows a STUDENT sweep failure. Frontend owner
  must triage `docs/redesign/p4/evidence/defects-TEACHER.json`.
- Newer pushes cancel older in-progress runs (concurrency), so only the final
  SHA's run is a complete receipt; the final report quotes its run id.

## Neon branch lifecycle (measured)

| step | measurement |
|---|---|
| create branch from `main` | accepted; endpoint present in the create response |
| endpoint ready | first poll `active` (~3 s) |
| `prisma migrate deploy` | 3 s; 9 migrations found; no pending |
| load + EXPLAIN + integrity window | ~35 min |
| delete branch | HTTP **200**; 12:49:31Z → 12:49:32Z (**1 s**); its endpoint `ep-orange-lab-b9ht6dyf` count is now **0**; `main` + pre-existing backups remain |
