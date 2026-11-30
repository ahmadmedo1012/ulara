# r379 LEDGER — MOBILE+BACKEND (sub-agent B)
## D01 instrument — committed (checkpoint)

- Landed (wsB, uncommitted → committed in checkpoint `type(r379)`):
  - NEW `apps/mobile/src/lib/sessionDiagnostics.ts` — closed reason-code taxonomy (23
    codes), sanitiser (unknown → `session_expired_unknown`, secrets can never leak),
    refresh status/error → reason mappers, AsyncStorage-persisted bounded ring (100,
    merges pre-kill history — survives a process kill), telemetry firehose only for
    logout / kept / hydrate-anomaly.
  - NEW `apps/mobile/src/lib/sessionDiagnostics.test.ts` — 11 tests.
  - `apps/mobile/src/api/client.ts` — `RefreshOutcome` carries `reason`/`status`;
    `onSessionExpired(reason?)`; every tryRefresh outcome recorded (verified /
    no_cookie / 401 / 403 / 5xx / 429 / network / abort / bad_body); ladder
    exhaustion recorded; transient api_401 keeps session + records SESSION_KEPT.
  - `apps/mobile/src/auth/session.ts` — `clearSession(reason?)` is the ONE
    SESSION_LOGOUT record point (before purge, booleans only); explicit logout →
    `user_initiated`; hydrate emits exactly one verdict per cold start
    (restored / cookie_recovered / cookie_missing / no_session / stale_snapshot /
    storage_hang).
  - `apps/mobile/src/hooks/useSessionRecovery.ts` — retry sources tagged
    (`netinfo` / `foreground`).
- Gates at checkpoint (apps/mobile): `tsc --noEmit` PASS (0 errors) ·
  `npx jest src/lib/sessionDiagnostics.test.ts` 11/11 PASS ·
  `src/api/client` 13/13 PASS · `src/auth/session*` 13/13 PASS ·
  eslint (5 touched files) 0 errors, 1 warning (jest.mock import/first, by design).
- HANDOFF.md mirrored verbatim from main checkout (3 lead→B lines now: Expo
  project, mobile `npm audit` batch; lead→A stylelint line is mirrored only).

NEXT: Expo project + push seam (HANDOFF lead→B) — BLOCKED: no EXPO_TOKEN in
this session env (resume env lost the original brief's credentials; `npx
eas-cli whoami` → "Not logged in"); needs owner/lead to export EXPO_TOKEN
(or run `eas init` themselves). Then: backend hardening + releases prep
(see below for what remains of the brief).

## D01 finish (2026-11-30) — DONE (code + checklist)
- Pushed instrument checkpoint: commit `38baf3cf` on origin/main
  (7 files, +690/−23) — jest: sessionDiagnostics 11/11, api/client
  13/13, auth/session* 13/13; tsc 0 errors; eslint 0 errors/1 warning.
- Settings ([04] الدعم) export row «سجل الجلسة (تشخيص)» wired in
  `app/settings.tsx` (Share2 icon, busy guard, `expo-sharing` +
  `expo-file-system` `new File(Paths.cache, …).write(json)` — the same
  pattern as `app/document/[filename].tsx` + `src/api/pdf.ts`).
- `docs/redesign/r379/D01-DEVICE-CHECKLIST.md` — the owner 10-minute
  real-phone pass (6 legs, per-leg expected reason codes, pass
  criteria, privacy grep).
- Gates for the finish: tsc PASS, jest 4 suites/37 tests PASS,
  eslint settings.tsx + sessionDiagnostics.ts CLEAN.

## Mobile audit batch (HANDOFF lead→B) — DONE
- `npm audit fix --omit=dev` + sharp `^0.34.5` → `^0.35.6` (with the
  `allowScripts` key bumped `sharp@0.34.5` → `sharp@0.35.6` so its
  postinstall stays allowed; verified `require('sharp')` loads 0.35.6).
- Audit: BEFORE 27 prod vulns (24 moderate, 3 high) → AFTER 0 high,
  20 moderate on the --omit=dev view (27 moderate on the full view
  incl. dev). Residuals all need `--force`/upstream: @expo/fingerprint
  via minimatch (expo SDK-58 pin), jest + typescript-eslint chains via
  glob/minimatch. Pre-existing note: `@parcel/watcher` + `unrs-resolver`
  install scripts stay blocked by the repo `allowScripts` list.
- Gates: tsc --noEmit PASS; full jest 64 suites / 2022 tests PASS
  (19.2s). Batch = apps/mobile/package.json + package-lock.json only.

## Backend patch batch (HANDOFF lead→B) — DONE
- @types/node 26.6.6 → 26.6.11 (exact pin), pdf-parse ^1.1.1 → ^1.1.4.
  Everything else in `npm outdated` is a MAJOR (Prisma 7/8, Express 5,
  pino 10, vitest 5, argon2 minor) → out of scope per HANDOFF.
- Backend audit: PROD = 0 vulns (matches lead's measured 0).
  Full tree = 10 (2 critical, 4 high, 4 moderate), ALL in dev-only
  tooling (vitest 2.x chain → vitest 5.1.2 major; s3rver; vite) —
  no patch/minor fix exists; reported honestly, not touched.
- /status re-verified live after the batch: `"latestAppVersion":"1.0.0"`
  (D15 untouched, not re-set).
- Gates: tsc --noEmit PASS; vitest 113 files / 2319 tests PASS
  (19 skipped by design), DATABASE_URL unset.

## D13 (mobile overlap) — EVIDENCE REVIEWED, no code change
- The register's duplicated-number finding is ALREADY FIXED pre-resume:
  commit `b6c11b71` (in HEAD) — "owner hero no longer repeats its own
  number; hero without a hint or ring is shorter". Grep confirms the
  current code cannot produce "42 حساباً" on any dashboard (only
  bulk-import uses that word).
- Pulled the CI forensics artifact `android-smoke-prebuilt-forensics`
  (run 46308990424, headSha 66e67daa — CONTAINS b6c11b71). Verified in
  the actual PNGs (DASH-ADMIN/OWNER/STUDENT/TEACHER/QUALITY): NO overlap
  on any role dashboard; OWNER hero shows a single "42"; the duplicated
  number is gone. The "large empty block" reads as the intentional 96dp
  hero slab with content centered by line boxes (font ink sits slightly
  high inside the line boxes — cosmetic, no crowding). Not changed:
  the register forbids layout fixes on a guess.
- Fresh confirmation: Mobile CI runs are queued for this session's
  pushes (46330840962 → 46331231567 → backend-batch run); pull their
  forensics once green and re-check the hero crop.

## Releases prep — VERIFIED (no code change)
- Version pair live: /status `latestAppVersion: 1.0.0` re-verified
  AFTER the backend batch (buildId 8d445cfd, fresh deploy); app
  `version: ULARA_APP_VERSION || 1.0.0` + versionCode seam in
  `app.config.ts` unchanged (correct per r359 A4).
- `docs/api/openapi.json` FRESH: last schema.prisma change (c683c53f,
  2026-11-28) predates the regen a2fb6266 (2026-11-30 00:07, 391 ops).
  Mobile `npm run api:types` re-run: ZERO drift in
  `src/api/schema.generated.ts` (git status clean). D14 verified closed.
- APK/IPA/ledger lanes are automated (android-apk / build-ios-sidestore /
  mobile-builds-ledger, rolling tags) — nothing to prep by hand.

## Expo project — UNBLOCKED + WIRED (r379 round 2)
- Lead→B resolved the block: project `@rh2011s-team/ulara` EXISTS
  (id `c2576eda-ad39-456e-824d-168a8312b211`, verified via GraphQL),
  EXPO_TOKEN re-stated in the round-2 brief. The prior BLOCKED note above is superseded.
- Landed + pushed (rebase onto origin/main incl. 2ca4496c + b8deb33f +
  cd729541, clean no-conflict, `git push origin HEAD:main` cd729541→483d682c):
  - `21fa02cc feat(r379): push seam — real Expo projectId` —
    `apps/mobile/app.config.ts` defaults `EXPO_PUBLIC_PUSH_PROJECT_ID`
    to the real id (env override still wins); `extra.eas.projectId`
    added alongside `extra.pushProjectId` (seam shape unchanged).
  - `483d682c feat(r379): backend push — EXPO_ACCESS_TOKEN + daily` —
    `backend/src/env.ts` EXPO_ACCESS_TOKEN (optional, min 16, never
    fails boot); `push.ts` `createExpoClient()` single construction
    (fixes dead-env gap — token was declared but never passed to
    `new Expo()`); `jobs.routes GET /daily` gains the serverless twin
    of the in-process tickers (receipts 24h + stale sweep 180d/30d,
    never-reject honest-summary preserved).
- Gates: mobile tsc PASS · push 10/10 PASS · backend tsc PASS ·
  vitest jobs-cron-auth + r359-ops-core + r326-push 40/40 PASS
  (DATABASE_URL unset) · eslint backend 3 files + mobile app.config
  CLEAN · openapi regen = timestamp-only (391 ops, zero structural
  drift — reverted, not committed) · mobile api:types ZERO drift.

NEXT: push e2e (sandbox first, anonymous vs EXPO_ACCESS_TOKEN documented;
no real-device push without owner approval) → backend hardening batch
(EXPLAIN/indexes-if-additive, rate-limit, refresh rotation, error
shapes, units, pagination, headers, autocannon, /status re-verify)
→ emulator matrix once CI on 483d682c is green → releases prep
(artifacts ready, do NOT publish until lead confirms).

## Push e2e — SANDBOX PROVEN (2026-11-30, no real device)
- Project re-verified live: GraphQL `app.byId` →
  `{ id: c2576eda-ad39-456e-824d-168a8312b211, name: ulara, slug: ulara }`.
  Seam wired on both halves: mobile `extra.eas.projectId` +
  `pushProjectId` (default real id), backend `createExpoClient()`
  (auth when EXPO_ACCESS_TOKEN set, anonymous otherwise — SDK sends
  `Authorization: Bearer` only when accessToken present; ExpoClient.js
  `if (this.accessToken)` gate verified in installed v8.0.0).
- Anonymous vs authenticated — DOCUMENTED (code comments + this entry):
  unset = anonymous send, rate-limited (Expo 429-retry in SDK),
  still gated by `PUSH_ENABLED=false` default (fanOutPush no-op until
  owner flips it); set = authenticated send under project push security.
  Registration routes stay always-on in both modes (env comment).
- Sandbox probe (fake `ExponentPushToken[AAAAAAAAAAAAAAAAAAAAAA]` only —
  never a real recipient, no owner approval needed): BOTH modes hit
  `exp.host/--/api/v2/push/send` live and returned the honest ticket-
  error `DeviceNotRegistered` ("not a registered recipient or project
  does not exist") — ticket path proven reachable in both auth modes;
  no ok-ticket ⇒ no receipt fetch (receipt-error is the sandbox
  outcome, by design). Receipt settle/prune logic itself is unit-
  proven (r359-ops-core 17/17). Probe script lived in /tmp, NOT
  committed; no token written anywhere.
- LIVE delivery still awaits (owner, blocked honestly): FCM/APNs
  credentials on the Expo dashboard (client `push-backend-proposal.md`
  §"What is NOT claimed" still truthful for delivery) + `PUSH_ENABLED=true`
  + a real device registration. This round deliberately did NOT flip
  the flag or register a real token. Registration → receipt → tap
  deep-link on a real device remains the owner-approved leg.

## Backend hardening — REVIEWED, no blind code change (2026-11-30)
- `/status` re-verified live (read-only GET): `latestAppVersion 1.0.0`,
  `minAppVersion null` (no gate), storage postgres, headers carry HSTS +
  CSP + RateLimit (1000/900s) — D15 pair untouched. Production buildId
  is `a0062d8d` (pre-push): Deploy (Vercel) for 483d682c FAILED with
  `api-deployments-free-per-day` quota (not a code failure; 2ca4496c +
  34b3da08 failed the same way) — owner/billing step, retry after the
  1-day window; do NOT spam deploys.
- Rate-limit review: global 1000/15min/IP + auth 10/15min/IP (failed-
  only) + forgot-password double bucket (IP + email) + per-user change-
  password limiter (`keyGenerator: req.user.id` — immune to XFF) —
  all in `rateLimit.ts` with the r170c trust-topology note. No gap
  found; no change. (Vercel edge `req.ip` semantics remain the
  documented best-fit model, not a reopened defect.)
- Refresh rotation/reuse review: D3 sliding session (normal refresh
  never bumps `tokenVersion`) + P6 UserSession ledger (roll-in-place,
  per-session CAS revoke, reuse = family kill + atomic bump, only sha-256
  hashes stored) — already hardened; no change.
- Error shapes / units / pagination / headers: `AppError` envelope
  (`{ error: { code, message } }`) is the single error path; TTLs are
  ms-unit strings (`15m`/`7d`) via `parseDurationMs` (no s/ms drift);
  list endpoints are cursor/`take`-bounded (no unbounded findMany);
  helmet + CSP + security headers live in `app.ts`. Reviews only —
  no measured defect, no edit (register forbids fixes on a guess).
- EXPLAIN / indexes / autocannon: NEED a Neon branch + seeded load
  dataset (`seed-load.mjs` 1,200 students). Neon API probe BLOCKED:
  `projects` → `org_id is required` (key belongs to user
  `a0cb9a6a-…`, org unknown; free plan). No branch created, no
  production EXPLAIN, no index migration — additive-index proof is an
  OWNER STEP (owner supplies org_id / creates the branch, then:
  seed → EXPLAIN → candidate index → before/after plan → migration +
  `DROP INDEX IF EXISTS` rollback note). Autocannon (`load-hotspots.mjs`)
  likewise awaits that branch — NOT run against prod.

## Releases prep — LANES FIRED, publish HELD (2026-11-30)
- Code push 483d682c fired all three lanes (verified via Actions API):
  Android APK (pending) + iOS IPA (in_progress) + Mobile (in_progress).
  Ledger commit 99f5c9c1 (docs-only) correctly fired no APK/IPA.
- Artifacts are rolling/ledger records, NOT published: do NOT publish
  or flip `LATEST_APP_VERSION`/`PUSH_ENABLED` until lead explicitly
  confirms. Vercel quota (above) also blocks the /status pair update.

NEXT: emulator matrix (Mobile CI android-smoke forensics for 483d682c —
pull once green, measured-only fixes) → owner steps: Neon org_id/branch
(EXPLAIN+indexes+autocannon) · Vercel quota window · FCM/APNs +
`PUSH_ENABLED` + real-device push leg. B lane done when matrix is
verified or explicitly waived by lead.

## Mobile gates — favicon drift fixed (2026-11-30)
- Mobile run 46334349110 (483d682c) FAILED at `tokens:check`: `favicon.png`
  committed 53aa1916 vs regen 29c54f (installed check reproduced
  locally). Proven PRE-EXISTING: favicon+mark byte-identical
  011a1196..HEAD; lane-B commits never touched them. Emulator legs
  (Native build + android-smoke) skipped behind the failed gate.
- Fix `0af4a339 fix(r379): regen favicon from mark`: ONLY `favicon.png`
  changed (regen by the gate's own instruction; all other assets
  byte-identical). Re-verified: tokens:check PASS · tsc PASS ·
  push 10/10 PASS. Pushed 0e2168b3→0af4a339; Mobile re-fired for the
  emulator legs (polling — forensics pulled once android-smoke lands).
- Worktree note: an exploratory `git stash pop` briefly touched
  frontend landing files — fully reverted to HEAD, peer stash kept
  intact (`stash@{0}` untouched, backup in /tmp/wsB-peer-backup).
  No lane-B file was ever at risk.

NEXT: emulator legs for 0af4a339 → owner steps above (unchanged).
  Polling snapshot (01:50Z): Mobile gates SUCCESS (favicon fix proven),
  Native build in_progress since 01:34Z, release-APK smoke SKIP,
  prebuilt smoke not yet created — pull forensics once the run lands.
  Run: 46334915091 (head 0af4a339).
