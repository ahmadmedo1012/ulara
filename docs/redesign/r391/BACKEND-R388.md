# r391 — backend `r388-excellence` intake (verified on `main` @ `5da70e2a`)

`git cherry -v origin/main origin/backend/r388-excellence` listed 13 commits:
one already applied by patch-id (`4454f900`, webhook recipient redaction), twelve
whose patch ids differ because the work was **re-landed during r389/r390**.
Each intent was checked against the tree, not assumed:

| r388 commit | intent | present on `main` — evidence |
|---|---|---|
| `bbe4d2af` | cross-spawn command-injection advisory | `package-lock.json` resolves `node_modules/cross-spawn` **7.1.2** (patched line ≥ 7.0.6) |
| `1fb385b4` | request correlation ids + structured access logs | `backend/src/http/middleware/requestContext.ts` (`REQUEST_ID_HEADER`, `sanitizeLogPath`, quiet paths, no query/cookie/token in the line) + `backend/tests/http/request-context.test.ts` |
| `9a96153e` | prune expired idempotency rows daily | `backend/src/scheduler.ts:243 pruneIdempotencyRecords` + the scheduled call at `:383` |
| `79087551` | prune expired auth tokens / long-revoked sessions | `backend/src/scheduler.ts:317 pruneAuthArtifacts` + scheduled call at `:393` |
| `40025d72` | developer origins out of the production CORS default | `backend/src/env.ts:264 parseCorsOrigins(raw, isProduction)` → `PRODUCTION_CORS_ORIGINS` vs `DEVELOPMENT_CORS_ORIGINS` |
| `afb1b6ee` | sanitise log paths without a control-character regex | `requestContext.ts sanitizeLogPath` uses an explicit code-point filter (the repo lint rule forbids the regex) |
| `3017856b` | backend map / architecture / contracts / security / ops docs | `docs/backend/`, `docs/architecture/`, `BACKEND.md` on `main` |
| `4454f900` | keep raw recipients out of webhook logs | applied by patch-id (`git cherry` shows `+`) |
| `9283cfb9` | mail logs without raw recipients; expose request id via CORS | `backend/src/app.ts:225` (the r388 expose-headers comment) + test `(d2)` in `request-context.test.ts` |
| `1a1528b7` | one hardened `/live/sessions` router | `live.routes.ts` documents the whole lifecycle on one router; mounted once from `app.ts` |
| `2cefb6c9` | refuse a duplicate that is still executing | `backend/src/http/middleware/idempotency.ts` (in-flight refusal) |
| `2b3c1aa` | record the shadowed-route finding + contract delta | `docs/redesign/r389/` on `main` |
| `92e0a509` | never truncate a running session out of the caller's list | `backend/src/modules/live/core.ts:44` documents the never-truncated contract |

**Decision:** nothing is cherry-picked — the branch's content is already on
`main` through later rounds; re-applying it would duplicate or regress. The
branch is preserved as `git bundle` `/tmp/r388-excellence.bundle`
(`origin/main..origin/backend/r388-excellence`, 66 KB) for the owner, then
deleted.

Backend suite run on `main` with `DATABASE_URL` unset is the acceptance gate for
this intake (log: `/tmp/be-tests.log`).
