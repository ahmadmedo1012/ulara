# Backend audit against five public backend skill packs (r395)

Sources read as reference text only: wshobson/agents `nodejs-backend-patterns` and `api-design-principles`; supabase/agent-skills `supabase-postgres-best-practices`; goldbergyoni/nodebestpractices; langfuse `backend-dev-guidelines`. Measured on main at 2537ddc8, `backend/src`, non-test files.

## Already met
| Rule (skill) | Where it holds |
|---|---|
| Compression, graceful shutdown, server timeouts, health check (nodejs-backend-patterns) | `lib/compression.ts`, `index.ts`, `app.ts` |
| Central error handler, no empty catch, unhandled rejection handlers (nodebestpractices 2.4, 2.10) | `http/middleware/errorHandler.ts`, `index.ts`; 0 empty catches; all 7 `.then` chains handled |
| Config only through the env module (langfuse) | 4 `process.env` reads outside `env.ts`, each documented |
| Validate input with zod; rate limits (api-design) | `http/validate.ts`, route limiters (`tests/contract/r393-route-limiters.test.ts`) |
| Tenant filter on every query (langfuse) | `lib/tenant-guards`, 40 tests |
| Index every FK on hot paths (supabase query-) | static audit: 39 FK columns without an index, all cold paths (r388 retention and r370 dashboard indexes cover the hot ones) |
| Short transactions, no network inside (supabase lock-) | script check: 0 of 135 `$transaction` callbacks call fetch, mail, storage or push |
| Connection pooling (supabase conn-) | `docs/deployment.md` (Neon pooler, direct URL derivation) and `migrate-lock` test |

## Unbounded `findMany` (126 of 249 calls have no `take`)
Classified by the shape of the query, not by guess:
| Class | Count | Why it is bounded | Decision |
|---|---|---|---|
| per actor (studentId, userId, teacherId, authorId in the where) | 59 | one user's own rows | leave |
| id batch (`in: [...]`) | 18 | size set by a bounded id list | leave |
| id-only fan-out (`select: { id: true }`) | 14 | notification recipients; a cap would silently drop recipients | leave; if scale demands it, batch by cursor, never cap |
| per parent (offeringId, courseId, ...) | 5 | one parent's children | leave |
| other | 30 | small reference tables (institutionType, featureFlag, platformSetting, regulatoryAuthority, credentialType, rolePermission), per-attempt answers, per-paper annotations, admin catalogue lists | leave; the only queue that can grow without a parent is `GET /exams/moderation-queue` (PENDING_REVIEW templates), see below |
Result: no blind cap added. A cap on a read that has a semantic meaning (recipients, answers of one attempt, all permissions of a role) changes behaviour for no measured gain. The moderation queue was the one list worth a cap: `GET /exams/moderation-queue` now takes at most 500 PENDING_REVIEW templates, oldest first (`moderationQueueArgs()` in `modules/exams/exam-helpers.ts`), same filter, include and order.

## Added by this audit
- `SLOW_QUERY_MS` (default 500, 0 = off, off in tests): warning `[db] slow query` with model, action and ms only, never args or SQL. `lib/slow-query.ts`, 4 tests. Use the log to decide the next cap or cursor change from data.

## Done in backward-compatible form
- P5 ETag/304: `allowPublicRevalidation` (`lib/http-cache.ts`) sets `Cache-Control: public, no-cache` and `Vary: Authorization, Cookie` for anonymous callers only; Express's weak ETag then answers 304 on an unchanged body. Applied to `GET /colleges`, `GET /colleges/leaderboard` and `GET /colleges/:id` (anonymous only; an authenticated caller keeps `no-store`). The default `no-store` policy (pinned by `tests/http/request-context.test.ts`) is untouched. Extend one list at a time, only for anonymous, tenant-free reads.
- P3 cursor paging: `cursorPaginationSchema`, `pageWindow`, `pageResult` in `lib/pagination.ts`. `?cursor=` (empty) starts a walk, `?cursor=<id>` continues it, `meta.nextCursor` appears only in cursor mode. Without the param the response is byte-identical to before. Applied to `GET /posts` and `GET /courses` (with an `id` tiebreaker in `orderBy`). The remaining offset lists (about 40) move over the same way when a list needs it.
- P4 service extraction, in slices: pure rules out of the three big route files into `modules/<domain>/`, re-exported from the route file so every pinned test keeps its import. Slice 1: `modules/exams/exam-helpers.ts` (4 helpers, new tests). Slice 2: `modules/learning/learning-rules.ts` (11 rules). Slice 3: `modules/ai/mastery-rules.ts` (5 rules; `worstGapMastery` stays in `ai.routes.ts` because `tests/modules/ai-provider.test.ts` pins that text). Also: `decideWatchState` (high-water clamp, server 95% completion, monotonic completed flag) in the learning rules, 5 characterisation tests, the watch-tick transaction itself untouched. Next: other DB-touching handlers, one characterisation test each.

## Not done, on purpose
- Blind caps on the 126 unbounded `findMany` calls (see classification above).
- Cursor mode on the other offset lists and ETag on tenant-scoped lists: no measured need; the slow-query log decides.
