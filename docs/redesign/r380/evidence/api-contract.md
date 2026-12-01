# r380 — API contract evidence (backend lane)

Commands were run on this worktree at `HEAD` after the authz + load work; every
number is command output from this round.

## 1. OpenAPI — generated, no schema drift

```text
$ npm run api:openapi
contract snapshot covered: 13 operation(s)
⚠️  3 honest warning(s):
  - GET  /api/v1/live/sessions           duplicate registration — kept the first
  - POST /api/v1/live/sessions           duplicate registration — kept the first
  - POST /api/v1/live/sessions/:id/lifecycle duplicate registration — kept the first
```

- Generated spec: **391 operations / 318 paths**, `contractSnapshotCovered: 13`.
- `git diff docs/api/openapi.json` after regeneration: **one line** —
  `x-generator.generatedAt` (`2026-11-29T22:06:54Z` → `2026-12-01T12:40:09Z`).
  No path, operation, schema or example changed. The timestamp-only churn was
  reverted (the committed file is the source for the mobile type generator, and
  a timestamp is not information).
- The three duplicate registrations are pre-existing and already reported by the
  generator as warnings; they are not new routes from this round.

## 2. Mobile generated types — zero drift (the CI gate)

`apps/mobile/package.json` → `api:types` (`openapi-typescript@7.13.0`):

```text
$ npm run api:types
✨ openapi-typescript 7.13.0
🚀 ../../docs/api/openapi.json → src/api/schema.generated.ts [315.3ms]
$ git status --short src/api/schema.generated.ts
(empty)
```

So `docs/api/openapi.json` → `apps/mobile/src/api/schema.generated.ts` is
in sync byte-for-byte — the r380 backend changes touched no contract.

## 3. Mobile contract-check — every consumed endpoint exists

```text
$ npm run contract-check
consumed endpoints (mobile src): 217
registered routes (backend src):  390
unmatched consumed: 0
✔ contract-check: no drift — every consumed endpoint is registered by backend source
```

The 390-vs-391 difference is the known counting difference between the
contract-check's router walk and the OpenAPI generator's app-level walk (the
generator sees one app-mounted route the router walk does not). It is
pre-existing; unmatched is the number that matters and it is **0**.

## 4. DB-timeout behaviour — now a typed, retryable 503

Before this round, a Prisma connection-pool timeout (**P2024**) or operation
timeout (**P1008**) fell through the known-error branch to the catch-all:
`500 INTERNAL`, which both clients treat as a terminal error. That is the wrong
signal for a transient infrastructure state, and it also minted `HTTP_500`
alert rows for what is really DB saturation.

Changed in `backend/src/http/middleware/errorHandler.ts`:

| Prisma code | meaning | response | alert |
|---|---|---|---|
| `P2024` | timed out fetching a connection from the pool | `503` `DB_UNAVAILABLE` — «قاعدة البيانات مشغولة — أعد المحاولة بعد لحظات» | one throttled `warning / DB_TIMEOUT` |
| `P1008` | operation timed out | same | same |

Why this is safe:

- Both clients already branch on **503 + `DB_UNAVAILABLE`**:
  `apps/mobile/src/lib/queryClient.ts` retries it with backoff, the web
  `AuthPage` silent-retry predicate treats it as retryable
  (`frontend/src/pages/AuthPage.tsx:79`). The new mapping lights up existing
  behaviour instead of inventing a code.
- `withRetry` deliberately does **not** retry these codes: retrying a
  pool-timeout storm deepens the saturation. The retry belongs to the client
  (with backoff), which is where it now happens.
- The OWNER alert is throttled by the existing per-code 5-minute window, so a
  burst produces one row, not thousands.

Tests (`backend/tests/modules/error-handler-prisma.test.ts`, now **13/13**):
the two codes map to `503 DB_UNAVAILABLE` with the `DB_TIMEOUT` warning alert,
and `P2002` still maps to `409 CONFLICT` with **no** alert (4xx client faults
are not telemetry — the pre-existing rule).

```
$ npx vitest run tests/modules/error-handler-prisma.test.ts
Test Files  1 passed (1)
     Tests  13 passed (13)
```

`npm --prefix backend run typecheck` — clean (exit 0).

## 5. What was deliberately NOT changed

- No route signature, field, model or path was renamed (names are the API
  contract).
- The OpenAPI generator's duplicate-registration warnings were not “fixed” by
  deleting a registration: the three `live/sessions` registrations are real code
  paths and changing which one wins is a behaviour change outside this lane.
  Logged under `NEXT` in the ledger with the exact lines.
- No rate-limit or auth behaviour was touched (the authz matrix is evidence-only
  this round; see `authz-matrix.md`).
