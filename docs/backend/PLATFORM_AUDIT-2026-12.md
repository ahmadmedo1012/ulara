# Backend & Platform Audit — 2026-12-11 (qwen4 workstream)

Scope: backend (`backend/`), platform scripts (`scripts/`), dependency hygiene,
authz/tenant instrumentation, DB-ops tooling. Branch `agent/qwen4-backend-platform-20261211`
from `origin/main` (`4e0b4447`). PR targets `main`; **not merged** — owner integrates
after reviewing all four workstreams.

Every number below is a measured run on this box, not a carried figure.

---

## 1. Verification commands and actual results

| Command | Result |
|---|---|
| `cd backend && npx tsc --noEmit` | exit 0 (clean) |
| `cd backend && npx tsc --noEmit -p tsconfig.test.json` | exit 0 (clean) |
| `cd backend && npx vitest run` | **135 files passed \| 1 skipped (136); 2486 tests passed \| 19 skipped (2505); 8.64 s** |
| `cd backend && npx vitest run tests/modules/storage-s3-live.test.ts tests/modules/storage-s3-wire.test.ts` | **2 files passed; 36 tests passed; 438 ms** |
| `npm audit` (full) | before **7** (4 moderate, 3 high) → after **3 moderate** |
| `npm audit --omit=dev` | **0** before and after (production clean) |
| `node scripts/gates/license-gate.mjs` | **GREEN — 1448 package versions**, no copyleft forcing disclosure, no unknown license |
| `node scripts/gates/coverage-inventory.mjs` | pages 93; without direct test import **23 (baseline 23)**; parity 129 = implemented 119 / devicePending 2 / unsupported 3 / simulated 4 / externalConfig 1; **no category regressions** |
| `bash scripts/gates/size-gate.sh` | **GREEN** (no tracked file >500 KB outside allowlist; docs/ 2161 KB ≤ 100 MB; change adds 101 KB ≤ 5 MB) |
| `node scripts/generate-inventory.mjs` | 138 web pages, 134 mobile routes, **386 backend registrations**, 138 models; `docs/INVENTORY.md` unchanged (untracked generated artifact) |
| `bash scripts/deadcode/check.sh` | **pre-existing red on `origin/main`** — see §6; NOT introduced by this PR (confirmed by stash test) |

---

## 2. Dependency hygiene — s3rver chain removed (TD-13, measured)

`s3rver@3.7.1` was a dev-only fake S3 server pulled in by exactly one test,
`backend/tests/modules/storage-s3-live.test.ts`. It dragged four advisories through
its tree (`busboy`, `dicer`, `fast-xml-parser` ×4) with no non-breaking fix.

Change made:
- Replaced the s3rver server with an **in-process wire mock** (`node:http`, zero
  dependencies) inside the test file itself — same contract list preserved:
  path-style URLs, PUT/GET/HEAD, `206` + `Content-Range`, `404` → null,
  `416 InvalidRange`, content-type persistence, probe reachability, wrong-credential → `403`.
- Removed `"s3rver": "3.7.1"` from `backend/package.json`; deleted
  `backend/tests/types/s3rver.d.ts`.
- `npm install` pruned **77 packages**; regenerated `package-lock.json`.
- Removed now-orphaned `license-policy.json` review entries (`humanize-number`,
  `only` — both s3rver/koa transitive deps); regenerated `THIRD_PARTY_NOTICES.md`
  via `license-gate.mjs --write-notices` (hash `6e5d4689416a8002`).

Measured before/after (same change):

| Metric | Before | After |
|---|---|---|
| `npm audit` total | 7 (4 moderate, 3 high) | **3 moderate** |
| High-severity | 3 (s3rver, busboy, dicer) | **0** |
| `npm audit --omit=dev` | 0 | **0** |

The 3 remaining moderate advisories are the `svgo` → `css-select`/`css-what`
chain (root dev dep, used only by `scripts/art/export-svg.mjs` on our own SVG
assets). Latest `svgo` (4.1.0) is already installed and offers no compatible fix;
inputs are first-party files, not external. Recorded as **accepted dev-only risk**
in TD-13. No production path.

---

## 3. Confirmed defect fixed — `license-gate.mjs` non-ASCII path

`scripts/gates/license-gate.mjs` resolved its repo root with
`new URL("../..", import.meta.url).pathname`. `.pathname` stays **percent-encoded**,
so a repo directory containing non-ASCII characters (this repo's path holds Arabic)
resolved to a path that does not exist → `ENOENT` on the policy read. Reproduced
locally; CI is unaffected only because CI paths are ASCII.

Fix: `fileURLToPath(...)` (the repo already uses this correction in
`scripts/check-life.mjs`, confirming the convention). Verified: gate now runs
**GREEN** on the Arabic path.

Observed but **not changed** (other workstream ownership — `ember-public` lanes):
`scripts/brand/build-favicon-ico.mjs` and `scripts/art/r405/lanes/voice-scan.public.mjs`
carry the same `.pathname` root-resolution pattern. Left untouched; flagged for
their owners.

---

## 4. Authz instrumentation (read-only survey, measured)

`backend/scripts/audit-routes.mjs` (dependency-free, parses every Express handler):

```
files: 45 · routes: 386
  public (no auth, no service token):     15  (3.9%)
  authenticated / service-token:         371  (96.1%)
    ├─ declared role/capability:         189
    ├─ capability asserted in handler:     0
    └─ caller-scoped query only:        128
  mutations:                              206
  UNGUARDED mutations (all 3 layers off):   0
  mutations without a route limiter:      196
```

Public routes (15): auth (`register/login/refresh/logout/forgot-password/
reset-password/verify-email`), `POST /client-errors` (pre-auth crash telemetry),
`GET /colleges[/leaderboard/:id]`, `GET /invites/:code/validate`, `GET /ping`,
`/status`, `POST /resend` (webhook). All intentional.

`backend/scripts/authz-matrix.mjs` (r380, derived from the same source) access
classes: authenticated 143 · capability 127 · role-gated 101 (ADMIN/OWNER/TEACHER
36, OWNER 29, ADMIN|OWNER 25, STUDENT 6, OWNER|TEACHER 3, ADMIN|OWNER|QUALITY 2)
· public 15.

**Finding: zero unguarded mutations.** Every mutation carries at least one of
transport auth, declared role/capability, or caller-scoped query.

---

## 5. Security review (contract-level, from source)

- **JWT** (`lib/jwt.ts`): HS256 pinned on sign AND verify (allow-list blocks
  algorithm-confusion / `none` downgrade). `inst` claim is a routing hint only —
  every institution-scoped middleware re-resolves membership from the DB;
  the claim alone grants nothing. Refresh `jti` makes every minted string distinct.
- **Lockout** (`modules/auth/lockout.ts`): 5 failed logins → 15 min (60 s for
  `@test.ly` demo only). Counter incremented atomically in SQL and read back
  (race-free). Documented residual: attempts already mid-argon2-verify (~100 ms)
  past the lock check still complete — a **bounded overshoot, not a bypass**.
- **Rate limiting** (`http/middleware/rateLimit.ts`): global 1000/15 min (raised
  from 300 for shared-NAT campuses), strict auth limiter 10/15 min. Trust
  topology (r170c, probe-verified): behind exactly one appending proxy (Vercel/
  Render edge) `req.ip` is the edge address and client-supplied `X-Forwarded-For`
  does **not** key the limiter; direct exposure without one proxy makes IP-keyed
  limiters spoofable. Per-user/per-token limiters are immune to both shapes.
- **Idempotency** (`http/middleware/idempotency.ts`): in-progress duplicate →
  `409 IDEMPOTENCY_IN_PROGRESS` + `Retry-After` (refusal not stored); store only
  2xx/4xx (5xx is retryable, not an answer); best-effort upsert with 72 h retention.
- **Tenant isolation** (`lib/tenant-guards.ts`, r352 §4): the data model uses
  simple FKs with **no composite tenant-ownership constraints**, so every
  create/update accepting an FK proves the referenced record belongs to the
  caller's ACTIVE institution; cross-tenant misses throw `notFound` (no existence
  leak). 878 Prisma `find*/aggregate/count` call sites reviewed; route files
  without `institutionId` are the public/owner/system surfaces listed in §4.
- **Storage** (`lib/storage.ts`, 937 lines): hand-rolled AWS SigV4 over `fetch`
  (no AWS SDK); path-style addressing; `put()` pins `content-type: application/pdf`
  (the only producers are the two PDF upload routes); `storageKeyIsValid` gates
  every op; range reads slice honestly when the store ignores `Range`; presign
  capped by `MAX_PRESIGN_EXPIRES_SEC`. SigV4 acceptance proven by the pinned
  vector (`storage-sigv4.test.ts`) + the live wire test (§2).
- **Webhook** (`http/routes/webhooks.routes.ts`): Resend `svix` signature verified
  against the **raw bytes**; event parsed only from verified payload; failure →
  `401 WEBHOOK_SIGNATURE_INVALID`.
- **Validation** (`http/validate.ts`, r165f/D17-3): single-field Arabic zod message
  becomes the envelope; everything else keeps the generic envelope byte-identically.

---

## 6. Pre-existing gate conditions (NOT introduced by this PR)

Measured on `origin/main` @ `4e0b4447` and re-confirmed by stashing this branch's
changes and re-running the gates:

- **deadcode ratchet**: `knip.unusedExportedTypes` 31 → 32 and `jscpd.duplicateBlocks`
  229 → 231 are **already regressed on clean `origin/main`** (frontend is identical
  to main; this PR touches no frontend source). Baseline `scripts/deadcode/baseline.json`
  was last pinned at r406 (`06a6c957`) and has drifted behind main. Resolution
  (pay down or re-pin) belongs to the frontend/deadcode owner, not this workstream.
- **CI on main**: failures = Product sweep, Pixel check, CI (`E2E` shards 2/3 and
  3/3). `Surface drift` is `continue-on-error: true` (r397 owner order — advisory).
  These predate this branch.

This PR therefore does not worsen any gate; it removes one (the s3rver advisory
chain) and fixes one script defect (§3).

---

## 7. Risk register (severity)

| # | Risk | Severity | Status / mitigation |
|---|---|---|---|
| R1 | 196 of 206 mutations lack a **per-route** limiter | Medium | Covered by global 1000/15 min + auth on all 371 non-public routes; per-route limiters exist for sensitive ops (auth, password change). Design choice, not a defect. Monitor via `SLOW_QUERY_MS`. |
| R2 | Lockout bounded overshoot (attempts mid-argon2 complete past the lock check) | Low | Documented in `lockout.ts`; bounded, not a bypass; no DB transactions used. |
| R3 | IP-keyed limiters spoofable via `X-Forwarded-For` when not behind exactly one appending proxy | Low | Production topology (Vercel/Render edge) is safe; only direct/dev exposure is affected. Probe-verified (r170c). |
| R4 | `svgo`/`css-select`/`css-what` dev-only advisories | Low | Dev-only, first-party SVG input, no compatible fix at latest svgo. Accepted in TD-13. No production path. |
| R5 | No composite tenant-ownership FK constraints | Low | Guard layer proves membership per operation; cross-tenant misses are `notFound`. Defense-in-depth gap only. |
| R6 | deadcode baseline drifted behind main | Info | Pre-existing, frontend owner's item (§6). Not this PR's regression. |

---

## 8. Coverage measurements

- Route/permission inventory: **386 routes / 45 files**, 0 unguarded mutations (§4).
- Frontend page test-coverage inventory: 93 pages, 23 without direct test import
  (at baseline), no category regressions (§1).
- Backend registration count in `docs/INVENTORY.md`: **386** (matches audit-routes).

---

## 9. Changes shipped in this PR

1. `backend/tests/modules/storage-s3-live.test.ts` — rewritten against an in-process
   `node:http` wire mock (s3rver removed), contract preserved, 36 tests green.
2. `backend/package.json` — `s3rver` dev dep removed; `package-lock.json` regenerated.
3. `backend/tests/types/s3rver.d.ts` — deleted.
4. `scripts/gates/license-gate.mjs` — `fileURLToPath` root resolution (non-ASCII fix).
5. `scripts/gates/license-policy.json` — orphaned s3rver-dep entries removed.
6. `THIRD_PARTY_NOTICES.md` — regenerated (`--write-notices`).
7. `TECH_DEBT.md` — TD-13 updated: s3rver chain closed with measurement; svgo residual accepted.

No route, schema, or frontend source changed. Production runtime unaffected;
`npm audit --omit=dev` remains 0.

---

## 10. Not done / deferred (named, not silently skipped)

- DB integration suite (`npm run test:integration`) **cannot run here**: no local
  PostgreSQL and no Docker (`pg_ctl`/`psql`/`initdb`/`docker` all absent). The
  suite is opt-in and fail-closed (`tests/integration/guard.setup.ts`); it runs in
  CI against a validated local DB.
- `express-rate-limit 8`, `typescript 7`, `reanimated 4.8.0` major migrations
  (TD-11) — out of scope, owner-gated.
- The two `ember-public` lane scripts with the `.pathname` pattern (§3) — left to
  their owners.
- deadcode baseline re-pin (§6) — frontend/deadcode owner.