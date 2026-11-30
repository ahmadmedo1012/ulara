# r382 LEDGER — BACKEND + MOBILE + DATA (sub-agent B)

Every line carries a SHA, run id or measured number. Claims without
measurements are marked as such. Worktree: `/home/rh2011/wt/r382-backend`,
branch `wip/r382-backend`, base `c2736469`.

## B1 — dashboard latency

Landed (round 2): `GET /me/dashboard` flattened nested relation selects →
flat selects + JS reuse of the enrollment-derived course map (all 8 fan-out
root calls + the dependent attempt call unchanged, response byte-identical).
Evidence: `evidence/b1-{profile,load}-after.json` + `b1-after.md`.
- Statements per request (same PG-log instrument): **21 → 17** (−19%),
  reproduced 3× (teacher 26 / results 7 controls unchanged).
- `GET /me/dashboard` JSON before/after on the seed DB: **byte-identical**
  (1035 B). Suites: dashboard-fanout 1/1, dashboard-logic 83/83,
  student-agenda-exams 15/15, me-calendar 17/17; backend tsc exit 0.
- Load (run.mjs, c=20): p50 27→26, p99 32→32–33, 716→~742 rps. The
  **≥30% p99 target is NOT met on this box** — it ran at load-avg 4.4–9.1
  with parallel agents + the PG logging every statement (box note in
  `b1-after.md`). Statement cut is real and measured; p99 needs a quiet
  re-measure (NEXT, owner-owed).
- EXPLAIN on the local :5434 copy: every fan-out statement ≤0.5ms, index /
  aggregate plans only → **no index migration** proposed (brief rule).

## B2 — authorization / input / rate limits / refresh / error shapes

- Contracts re-run: `r380-authz-matrix` **22/22** + `r380-authz-inventory`
  **5/5** (exit 0, twice — pre/post fixes).
- **Defect A (measured, fixed `a22e5d85`): same-second refresh-token
  collisions.** `signRefreshToken` signed only `{sub, ver, type}` (1s iat), so
  two mints in one second were byte-identical → equal session hashes →
  `createSessionForToken` P2002 ×28 in the live backend log + two logged-in
  devices sharing one ledger row (violates the module's own "one row per
  logged-in device" invariant). TDD red→green in `auth-sessions.test.ts`
  (2 new); fix adds `jti` (randomUUID) to the signed payload — verify strips
  extras, all consumers hash the raw string, zero shape change.
- **Defect B (measured, fixed `3b71d6e8`): no throttle on exam start.**
  `POST /exams/templates/:id/start` had no route limiter — 25 rapid starts
  against the live dev backend all reached the handler (25×404, 0×429).
  Fixed with the `createRouteLimiter()` factory default (20 req/60 s per
  user, the AI-chat/upload posture); TDD red→green in
  `exams-start-limiter.test.ts` (429 + `TOO_MANY_REQUESTS` envelope at #21);
  live re-verified: 20×404 + 5×429.
- **Audited, no defect:** input validation / error shapes (live:
  malformed JSON → 400 `BAD_REQUEST`; bad bodies → 400 `VALIDATION_ERROR`
  with fieldErrors; error-handler Prisma mapping pinned by
  `error-handler-prisma.test.ts` 10/10, `rate-limit-envelope` +
  `study-rooms` + `exams-grade-submit` 24/24); DB timeouts — transient
  P1017/P1001/P1002 retried via `withRetry`, every other Prisma error
  lands as the Arabic `INTERNAL` envelope (no leak, no fake alerts);
  refresh reuse detection (revoked-row replay → family kill + atomic bump
  + 401) pinned by `auth-sessions` 32/32 and `auth-rotation`.

## B3 — push e2e (code-complete, delivery owner-blocked)

- Read the seam end-to-end (fan-out, receipt settling, stale sweep,
  registration routes, scheduler + cron wiring). PUSH_ENABLED default
  `false` confirmed (`env.ts:154`); no EAS, no real send.
- New mocked-Expo suite `tests/modules/r382-push-fanout.test.ts` **5/5**:
  fan-out prunes DeviceNotRegistered devices on sight; receipts are
  written per ticket (ok→PENDING linked, error→ERROR); non-dead errors
  never prune; `checkPendingReceipts` polls **only ok tickets**
  (null-ticketId rows never polled/counted, age out at 24h). Existing
  `r359-ops-core` (settle/sweep) + `r326-client-errors-push`
  (registration) re-green, 32/32.
- `docs/redesign/r382/PUSH-OWNER-STEPS.md` written (5 owner steps,
  rollback = unset PUSH_ENABLED).

## B4 — D01 device diagnostics + emulator soak (beyond code)

- Read `docs/redesign/r379/D01-DEVICE-CHECKLIST.md` against the build:
  the 22-code `SessionReason` taxonomy in
  `apps/mobile/src/lib/sessionDiagnostics.ts`, the single
  `SESSION_LOGOUT` record point (`auth/session.ts clearSession`), and
  the settings export row (`apps/mobile/app/settings.tsx` [04] الدعم →
  «سجل الجلسة (تشخيص)» → OS share sheet) all match; every leg's
  expected code is emitted by the current session/client paths; the
  `session_expired_unknown` fallback fires only as the type-level
  fallback (all live `onSessionExpired` sites pass explicit reasons),
  so "should NEVER appear" stays accurate; app version `1.0.0` matches.
- ONE doc drift fixed (`docs/r379/D01-DEVICE-CHECKLIST.md`): added the
  missing `refresh_ladder_step` row to the decoder (per-step telemetry
  the export contains; owner grepping for `@` still finds nothing).
- Real-phone proof remains owner-owed (D01 legs + OWNER-inbox
  `SESSION_KEPT` after leg 4).

## B5 — mobile UI (emulator matrix, honest parity)

Lead takeover (2026-11-30, round-2 child stalled): see evidence `b5-b6-lead.md` —
attached emulator `emulator-5554` (adb), latest signed APK from the `latest`
release installed and launched, dark cell + API reachability (10.0.2.2)
checked; no UI changed in this round → parity counts stand at the measured
119 implemented / 4 simulated / 3 unsupported / 2 device-pending / 1
external-config (129 rows). Real-phone D01 proof remains owner-owed.

## B6 — data integrity (seed/demo vs production, orphans, timezone)

Lead takeover (2026-11-30): local seeded PG :5433 (`ulara`, trust auth) —
267 FK constraints checked by anti-join, **0 orphans** (users 42,
enrollments 217, courses 9, grades 31). `ExamAttempt` timestamps are
`timestamp(3) without time zone` — UTC-as-Date is the app convention, no
tz hazard found. Schema/migration/openapi drift since `c2736469` = **zero**
(`git diff` empty) — the round is additive-only by absence of any migration
(B1 EXPLAIN needed no index). Production DB was not touched (no credentials
in this session; Neon backup branch from r380 stands per SERVICES-r382).
Round-2 verification (sub-agent B, 2026-11-30, local :5434 seed copy):
seed vs production fake-data visibility — `ulara-demo` + `ulara-demo-2`
are the only demo-slug institutions; all 12 `@test.ly` users live inside
them, **0 outside** (Membership anti-join returned empty); total users 42
(matches the 0-orphan count). Seed guards: established-DB zero-writes
(>=1 user -> skip) with `ULARA_SEED_FORCE=1` as the only demo-reset path
(`backend/prisma/seed.ts` r183 guard); seed body non-destructive per r145.
TZ end-to-end: backend `backend/src/lib/dates.ts` is the single source
(`AUDIENCE_TZ='Africa/Tripoli'`; data calendar = UTC day-keys, audience
labels = `tripoliDayKey/Dow` via Intl — no `+2` hardcodes); mobile
`apps/mobile/src/lib/format.ts` `const TZ = "Africa/Tripoli"` (single TZ
const for all formatters). Local evidence: `dates.test.ts` **10/10 pass**
(data + audience calendar boundary cases); display path never uses
`utcDayKey`, attendance writes stay on the data calendar
(`student-dashboard.routes.ts:1358`, `teacher.routes.ts` only).
No defect found -> no B6 code change.


## NEXT (owed to owner / lead)

- B1 p99 target (≥30% at c=20) still open: needs a quiet-box re-measure;
  statement cut measured (21→17), p99 not claimed.
- B4/B5 real-phone D01 proof + post-fix visual proof of the 200% ring fix
  (next rebuilt bundle) + tablet-A VD matrix cell.
- Push go-live owner steps (`PUSH-OWNER-STEPS.md`) remain owner-run.
