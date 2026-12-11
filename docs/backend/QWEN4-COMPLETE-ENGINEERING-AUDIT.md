# QWEN4 — Complete Backend & Platform Engineering Audit

**Workstream:** qwen4 (backend architect / DB engineer / app-security / API designer / reliability).
**Branch:** `agent/qwen4-backend-platform-20261211`, from `origin/main`.
**PR:** #126 → `main`. **Not merged, not deployed, no production data touched, no frontend/mobile source touched.**

Every number below is a fresh measurement on this box (2026-12-11), not a carried figure.

---

## 1. Repository baseline and commit SHA

| Item | Value |
|---|---|
| Baseline `origin/main` | `4e0b444796d31ab26e285fc6546091ffd3b91542` |
| Branch HEAD | `da71ce796d19b1f0c7175acc97961a5f9414eb28` |
| Commits on branch (oldest→newest) | `9a80dede` → `ff3d3ecf` → `72384747` → `da71ce79` |
| Diff vs `origin/main` | 16 files changed, +915 / −1132 |
| Frontend/mobile files touched | **0** (`git diff origin/main...HEAD --name-only -- frontend/ apps/` = empty) |

---

## 2. Complete tracked-file inventory

| Scope | Tracked files |
|---|---|
| Whole repository (`git ls-files`) | **5673** |
| Owned scope (`backend/ scripts/ .github/ tools/ api/`) | **534** |
| — `backend/` | 342 |
| — `scripts/` | 163 |
| — `.github/` | 23 |
| Owned LOC (`backend/ scripts/ .github/ tools/ api/`) | **150,501** |

Generated, untracked (never committed): `backend/.vitest/`, `frontend/.vitest/`, `docs/INVENTORY.md`
(`scripts/generate-inventory.mjs`, do not hand-edit).

---

## 3. Every route and authorization category

Source of truth: `backend/scripts/audit-routes.mjs` (dependency-free, parses every Express handler) — fresh run:

```
files: 45 · routes: 386
  public (no auth, no service token):        15  (3.9%)
  authenticated / service-token:            371  (96.1%)
    ├─ declared role/capability middleware:  189
    ├─ capability asserted in the handler:     0
    └─ caller-scoped query only:             128
  mutations:                                206
  UNGUARDED mutations (all three layers off):  0
  mutations without a route limiter:         196
```

**Finding: zero unguarded mutations.** Every mutation carries transport auth, a declared
role/capability, or a caller-scoped query. The 196 mutations without a *per-route* limiter
are covered by the global 1000 req/15 min/IP limiter plus auth on all 371 non-public routes;
sensitive ops (auth, password change) carry strict per-route limiters. Design choice, not a defect.

Public routes (15): auth `register/login/refresh/logout/forgot-password/reset-password/verify-email`,
`POST /client-errors`, `GET /colleges[/leaderboard/:id]`, `GET /invites/:code/validate`,
`GET /ping`, `GET /status`, `POST /resend` (webhook, fail-closed HMAC). All intentional.

`backend/scripts/authz-matrix.mjs` (r380) access classes: authenticated 143 · capability 127 ·
role-gated 101 (ADMIN/OWNER/TEACHER 36, OWNER 29, ADMIN|OWNER 25, STUDENT 6, OWNER|TEACHER 3,
ADMIN|OWNER|QUALITY 2) · public 15.

---

## 4. Prisma model and migration review

Fresh scan of `backend/prisma/schema.prisma`:

| Metric | Count |
|---|---|
| Models | **138** |
| Enums | **83** |
| `@@index` definitions | **272** |
| `@@unique` definitions | **54** |
| `institutionId` occurrences | 147 |
| Migrations (`prisma/migrations/`) | **10** (`0001_ulara_baseline` … `0010_r388_retention_indexes`) |

Tenant scoping: r178 foundation — `Institution` + `Membership`; the effective institutional role
always comes from `Membership.role`; `User.role` stays platform-level. Multi-institution scoping is
consistent: no model carrying `institutionId` has an `@@unique` that omits it.

The data model uses **simple FKs with no composite tenant-ownership constraints** (r352 §4). The
guard layer (`lib/tenant-guards.ts`) proves the referenced record belongs to the caller's ACTIVE
institution on every create/update that accepts an FK; cross-tenant misses throw `notFound` with no
existence leak. This is a defense-in-depth gap, not a live hole (see §10 R5).

`0010_r388_retention_indexes` was verified by `prisma validate` only. No `EXPLAIN (ANALYZE, BUFFERS)`
exists because this box has **no PostgreSQL and no Docker** (`pg_ctl`/`psql`/`initdb`/`docker` absent).
Real-engine verification is CI/owner-run only (§11).

---

## 5. Security verification matrix

| Area | Mechanism | Verified by |
|---|---|---|
| JWT | HS256 pinned on sign **and** verify allow-list (blocks algorithm-confusion / `none` downgrade); `inst` claim is a routing hint only — every institution-scoped middleware re-resolves membership from DB; refresh `jti` makes every mint distinct | `lib/jwt.ts` (157 lines) source review |
| Login lockout | 5 failed logins → 15 min (60 s for `@test.ly` demo only); counter incremented atomically in SQL and read back (race-free) | `modules/auth/lockout.ts` (48 lines); bounded overshoot documented, not a bypass |
| Rate limiting | global 1000/15 min/IP; strict auth limiter 10/15 min; behind exactly one appending proxy `req.ip` is the edge address, client `X-Forwarded-For` does not key the limiter | `http/middleware/rateLimit.ts`; probe-verified (r170c) |
| Idempotency | in-progress duplicate → `409 IDEMPOTENCY_IN_PROGRESS` + `Retry-After`; store only 2xx/4xx; best-effort upsert, 24 h retention | `http/middleware/idempotency.ts` (162 lines) |
| Tenant isolation | guard layer proves membership per op; cross-tenant misses are `notFound` (no existence leak) | `lib/tenant-guards.ts` (260 lines) |
| Storage | hand-rolled AWS SigV4 over `fetch` (no AWS SDK); path-style addressing; `storageKeyIsValid` gates every op; presign capped by `MAX_PRESIGN_EXPIRES_SEC`; body PUT declares key-driven `content-type` | pinned SigV4 vector + live wire test |
| Webhook | Resend `svix` signature verified against **raw bytes**; event parsed only from verified payload; failure → `401 WEBHOOK_SIGNATURE_INVALID`; missing secret → fail-closed 401 | `webhooks.routes.ts` source review |
| Validation | single-field Arabic zod message becomes the envelope; everything else keeps the generic envelope byte-identically | `http/validate.ts` |
| Secrets | no secret in code/logs; gitleaks clean | `gitleaks detect` → no leaks (local 8.30, stricter than CI 8.24.3) |
| Type safety | `as any` count in `src/` = **0**; raw-SQL sites = 24; `$queryRawUnsafe`/`$executeRawUnsafe` = **2** (both documented, parameterized) | fresh grep |
| Logging | `console.*` in `src/` = **1** (legit startup-error path in `env.ts`); structured logger elsewhere; pseudonymous `emailLogRef` for mail failures | fresh grep |

---

## 6. Domain-by-domain review

- **Auth:** access payload `{sub, role, inst, type:'access'}`; TTLs are env knobs (`JWT_ACCESS_TTL`/`JWT_REFRESH_TTL`, ms-unit strings via `parseDurationMs`). Forgot-password always returns a generic 200; `devInbox` URL only for `@test.ly` and only outside production (r342 t14 — previously leaked raw reset tokens).
- **Tenancy:** `requireInstitution` never trusts token role/`inst` alone; revoked membership or suspended institution takes effect on the next request → `403 INSTITUTION_CONTEXT_INVALID`. `resolveCallerInstitutionScope` re-verifies the `inst` claim against DB.
- **Appointments (r352):** seat uniqueness enforced **inside a transaction** with `SELECT pg_advisory_xact_lock(hashtext($1))` because `orgUnitId` is nullable (NULL ≠ NULL in gist, so an exclusion constraint cannot express the institution-wide seat) — documented strategy.
- **AI knowledge indexing:** `deleteMany` then `createMany` per course; lectures selected via `offering.course.institutionId`; quota failures fail **open** (cost control degraded, rate limiter still bounds) — logged, non-blocking.
- **Mail/outbox:** `MAIL_PROVIDER=none` default = logged no-op; `sendMailForUser` returns `sent|skipped_suppressed|failed`, never throws; suppressed (bounced/complained) users skipped; `EmailEvent` rows written per outcome. Weekly digest counts failures per user and continues.
- **Storage:** 4 `put()` producers — 2 PDF routes + transcript `.vtt` + SRT/VTT ingest. `contentTypeForStorageKey(key)` maps `.pdf`→`application/pdf`, `.vtt`→`text/vtt`, video exts, else `application/octet-stream` (honest, never a wrong guess).
- **Jobs:** `cronAuthMiddleware` requires `INTERNAL_SERVICE_TOKEN` (unset → fail-closed 403), compares via sha256 digests + `crypto.timingSafeEqual`. `GET /daily` runs four jobs in parallel with an **honest-summary contract**: every job never rejects; failures report `{ran:false, reason}` inside the summary while the route answers 200.

---

## 7. Performance measurements

- Pagination contract (`lib/pagination.ts`): `limit` coerce int positive **max 100, default 20**; `q` max 120; r395 additive keyset paging (`cursor` max 64) with look-ahead row trimmed. List endpoints are bounded.
- Unbounded reads (candidate list, block-aware scan): **132 of 256** `findMany` call sites have no `take`/`skip` in their call block. Clusters: `teacher-dashboard.routes.ts`, `exams.routes.ts`, `learning.routes.ts`, `institution.routes.ts`, several `r352-*.routes.ts`. This is a **candidate list, not a verdict** — several are intentionally bounded by upstream filters; each needs route-level confirmation before reporting as a defect.
- Mutation sites (candidate list): **237 of 269** `update/updateMany/delete/deleteMany/upsert` calls have a `where` without `institutionId`. Spot-checks show several are guarded by ownership/role checks rather than `institutionId` (e.g. `paperAnnotation.delete` checks `note.authorId !== req.user.id` unless ADMIN/OWNER; `researchPaper.updateMany` uses a conditional claim). Candidate list, not a verdict.
- Storage timeouts: `S3_PUT_TIMEOUT_MS = 60_000`, `S3_READ_TIMEOUT_MS = 30_000`. Vercel runtime guard: full read of a file > `RUNTIME_PDF_MAX_BYTES` → `413 PAYLOAD_TOO_LARGE` (platform 4.5 MB body wall, verified live); RANGE requests still slice.
- DB resilience: `withRetry` retries once on transient codes P1017/P1001/P1002 (Neon idle drops); P1004/P1010/P2002/P2025 treated permanent. Slow-query hook installed once when `SLOW_QUERY_MS > 0`.
- No `EXPLAIN`/p50/p95/p99 numbers exist (no local DB — §4, §11).

---

## 8. Test coverage and executed commands

Fresh runs on this box (HEAD `da71ce79`):

| Command | Result |
|---|---|
| `cd backend && npx tsc --noEmit` | **exit 0** |
| `cd backend && npx tsc --noEmit -p tsconfig.test.json` | **exit 0** |
| `cd backend && npm run test` (`vitest run`) | **139 files passed \| 1 skipped (140); 2525 tests passed \| 19 skipped (2544); 7.72 s** |
| `node node_modules/eslint/bin/eslint.js backend/tests/modules/institution-dto.test.ts` | **exit 0** (file outside lint scope by ignore pattern; CI lint covers `src` trees) |
| `gitleaks detect --no-git --source backend/tests/modules/institution-dto.test.ts` | **exit 0 — no leaks found** |
| `npm audit` (full) | **3 moderate** (`svgo` → `css-select`/`css-what`, dev-only) — re-measured 2026-12-11 on `wip/final-backend-20261211` (the earlier "0" claim here was wrong; the s3rver chain's 7 findings ARE gone) |
| `npm audit --omit=dev` | **0 vulnerabilities** |

Coverage shipped this branch:
- `ff3d3ecf` — storage `content-type` fix + 6 new cases (5 `contentTypeForStorageKey`, 1 wire `text/vtt`).
- `72384747` — `outbox-failed-path.test.ts` (133 lines, 6 tests) covering the mail `failed`/`SEND_FAILED` branch the always-succeeding mock left dark.
- `da71ce79` — 3 test files covering the remaining zero-direct-import modules (`org-unit-types`, `institution-dto`, `demo-cohort`), 304 insertions, 27 tests.

Zero-direct-import modules reduced **4 → 1**. `mastery-rules.ts` is pinned via the `ai.routes.ts`
re-export in `ai-logic.test.ts`.

---

## 9. Changes and commit hashes

| Commit | Change |
|---|---|
| `9a80dede` | Retire `s3rver@3.7.1` dev chain (in-process `node:http` wire mock replaces it; 77 packages pruned; lockfile −988 lines; `tests/types/s3rver.d.ts` deleted); `license-gate.mjs` non-ASCII root fix (`fileURLToPath`); `license-policy.json` orphaned entries removed; `THIRD_PARTY_NOTICES.md` regenerated; this audit doc introduced. |
| `ff3d3ecf` | **Storage fix:** S3 body PUT now declares key-driven `content-type` via new `contentTypeForStorageKey(key)` — transcript `.vtt` stopped landing as `application/pdf`. SigV4 pinned vector unchanged (its key is `.pdf`). |
| `72384747` | **Test:** `outbox-failed-path.test.ts` — covers the mail refusal branch (`SEND_FAILED` EmailEvent + `'failed'` return, suppressed-user skip, digest failed-count). |
| `da71ce79` | **Test:** 3 files covering `org-unit-types`, `institution-dto`, `demo-cohort` (zero-direct-import modules 4 → 1). |
| (this commit) | Rename audit doc to the brief's required name `QWEN4-COMPLETE-ENGINEERING-AUDIT.md` and complete all 12 sections. |

No route, schema, or frontend source changed. Production runtime unaffected.

---

## 10. Known risks and deferred work (severity)

| # | Risk | Severity | Status / mitigation |
|---|---|---|---|
| R1 | 196 of 206 mutations lack a **per-route** limiter | Medium | Covered by global 1000/15 min + auth on all 371 non-public routes; sensitive ops have strict limiters. Design choice. Monitor via `SLOW_QUERY_MS`. |
| R2 | Lockout bounded overshoot (attempts mid-argon2 complete past the lock check) | Low | Documented in `lockout.ts`; bounded, not a bypass. |
| R3 | IP-keyed limiters spoofable via `X-Forwarded-For` when not behind exactly one appending proxy | Low | Production topology (Vercel/Render edge) is safe; only direct/dev exposure affected. Probe-verified. |
| R4 | `svgo` → `css-select`/`css-what` dev-only advisories | Low — **accepted, not closed** | Fresh `npm audit` (2026-12-11) still reports the 3-moderate dev-only chain; no non-breaking fix exists (`svgo@4.1.0` is latest). Dev-only, first-party SVG input regardless. The s3rver chain (7 findings) is closed by this branch. |
| R5 | No composite tenant-ownership FK constraints | Low | Guard layer proves membership per op; cross-tenant misses are `notFound`. Defense-in-depth gap only. |
| R6 | deadcode baseline drifted behind main | Info | Pre-existing, frontend/deadcode owner's item. Not this PR's regression (confirmed by stash test on clean `origin/main`). |
| R7 | 132 unbounded `findMany` / 237 mutation `where` without `institutionId` | Info | Candidate lists (§7), not verdicts; need route-level ownership confirmation before reporting. |

Deferred (named, not silently skipped):
- DB integration suite (`npm run test:integration`) cannot run here (no PostgreSQL/Docker); opt-in, fail-closed (`tests/integration/guard.setup.ts`); runs in CI.
- `express-rate-limit 8`, `typescript 7`, `reanimated 4.8.0`, `vitest@5` major migrations (TD-11) — out of scope, owner-gated.
- Two `ember-public` lane scripts (`build-favicon-ico.mjs`, `voice-scan.public.mjs`) carry the same `.pathname` root pattern — left to their owners.
- deadcode baseline re-pin — frontend/deadcode owner.

---

## 11. Migration and operational considerations

- **Migrations:** 10, `0001_ulara_baseline` … `0010_r388_retention_indexes`. `0010` verified by `prisma validate` only. Real-engine verification (`prisma migrate deploy` + `EXPLAIN (ANALYZE, BUFFERS)` on the three retention-delete queries, before/after) is **CI/owner-run** — record results in `PERF.md`. No experimental migration is run against production.
- **Backward-compat / staged deployment:** no schema change is introduced by this branch, so no staged-deployment plan is needed here. Any future schema change must carry migration + safety review + backward-compat plan + DB integration tests + regenerated API contracts + rollback docs (brief requirement).
- **Serverless cold start:** single PrismaClient cached on `globalThis` (tsx watch leak guard); slow-query hook installed once. Vercel `fra1` + Neon PostgreSQL; `vercel.json` cron calls `GET /api/v1/jobs/daily` daily.
- **Jobs operational contract:** production runtime performs **zero writes** in the daily job path that touches test accounts (`ULARA_TEST_ACCOUNTS != 1` → `{ran:false}`); the public-password OWNER fixture can never be re-activated/healed (r352 FINAL CLOSURE §5).
- **Storage drivers:** `STORAGE_DRIVER=s3` requires S3_ENDPOINT/BUCKET/ACCESS_KEY_ID/SECRET_ACCESS_KEY (throws naming missing vars); `postgres` requires `deps.binaryObject` (fails closed, never degrades to local); `local` caps uploads 20 MB.

---

## 12. Remaining issues requiring owner decisions

1. **deadcode baseline re-pin** (`scripts/deadcode/baseline.json` last pinned at r406 `06a6c957`, drifted behind main) — frontend/deadcode owner; `knip.unusedExportedTypes` 31→32 and `jscpd.duplicateBlocks` 229→231 are already regressed on clean `origin/main`.
2. **TD-11 major-version bumps** — `express-rate-limit 8`, `typescript 7`, `reanimated 4.8.0`, `vitest@5`: owner-gated, planned-with-tests, not `--force`.
3. **Unbounded reads / mutation `where` lists** (§7) — owner decides whether to bound the 132 `findMany` clusters and confirm ownership on the 237 mutation sites, or accept them as documented design.
4. **`isOrgUnitType` dead export** — exported, zero `src/` call sites. Owner decides: delete or wire it.
5. **`NOT-DONE.md` dangling reference** — cited by `http/middleware/idempotency.ts:43` but not found at the cited path; `docs/backend/NOT-DONE.md` exists as the honest Arabic backlog. Owner decides whether to fix the citation.
6. **DB integration + `0010` EXPLAIN** — owner runs `npm run test:integration` + `prisma migrate deploy` on a test DB and records the three retention-delete measurements in `PERF.md`.

---

### Pre-existing gate conditions (NOT introduced by this PR)

Measured on `origin/main` @ `4e0b4447` and re-confirmed by stashing this branch's changes:
- **deadcode ratchet** regressed on clean `origin/main` (frontend identical to main; this PR touches no frontend source).
- **CI on main**: failures = Product sweep, Pixel check, CI E2E shards; `Surface drift` is `continue-on-error: true` (advisory, r397 owner order). These predate this branch.

This PR removes one gate condition (the s3rver advisory chain — 7 findings gone;
3 dev-only `svgo` moderates remain, production audit 0) and fixes one script
defect (license-gate non-ASCII root). It does not worsen any gate.