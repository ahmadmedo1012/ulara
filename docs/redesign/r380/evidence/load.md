# r380 — load + query evidence (backend lane)

Measured on a **disposable Neon branch**, never production. All numbers below
are command output from this round; no value was copied from another document.

## Environment

| item | value |
|---|---|
| branch | `r380-load-20261130T113919Z` (`br-still-voice-b9nvjm1n`), cloned from `main` (`br-aged-surf-b9ebjpna`) |
| endpoint | `ep-orange-lab-b9ht6dyf`, `read_write`, 0.25 CU (the project's fixed pilot compute) |
| branch ready | immediately (`current_state: active` on the first poll, ~3 s after create) |
| migrations | `prisma migrate deploy` → 9 migrations found, **No pending migrations to apply** (3 s) — the branch is a byte-copy of `main`'s schema |
| data | 46 users, 53 memberships, 217 enrollments, 309 notifications (the production copy) |
| app under test | this worktree's backend (`npx tsx src/index.ts`) on `:4801`, `NODE_ENV=development`, local test JWT secrets, `STORAGE_DRIVER=local` |
| client | `autocannon v9.0.0` from the sandbox to the branch (eu-central-1), one process |
| auth | real login (`student@test.ly`) + `POST /auth/select-institution` (`inst-ulara-showcase`); no auth bypass |

Two harness honesty notes: the per-IP global limiter is 1000 req / 15 min, so
each scenario was capped well inside one budget window (and the server was
restarted between groups to reset the in-memory buckets); invalid runs were
discarded, not averaged — see “Discarded runs” at the bottom.

## 1. HTTP load (autocannon)

| scenario | requests | connections | req/s | 2xx | non-2xx | errors | p50 | p75 | p90 | p95 | p99 |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| `GET /auth/me` | 300 | 20 | 21.4 | 300 | 0 | 0 | 754 | — | — | 2 170 | 2 240 |
| `GET /me/dashboard` | 150 | 20 | 4.7 | 150 | 0 | 0 | **3 686** | 4 088 | 5 796 | **7 040** | **7 432** |
| `GET /me/results` | 150 | 20 | 16.7 | 150 | 0 | 0 | 664 | 1 381 | 2 330 | 2 721 | 2 987 |
| `GET /me/notifications` | 150 | 20 | 16.7 | 150 | 0 | 0 | 408 | 853 | 3 262 | 5 170 | 5 187 |
| `GET /courses` | 150 | 20 | 18.8 | 150 | 0 | 0 | 868 | 981 | 1 077 | 1 497 | 1 580 |
| `POST /auth/login` | 40 | 10 | 13.3 | 40 | 0 | 0 | 498 | 681 | 1 087 | 1 110 | 1 191 |
| `POST /auth/refresh` | 50 | 10 | 5.6 | 50 | 0 | 0 | 1 465 | 2 162 | 2 407 | 2 880 | 2 882 |

Latency in **ms**; p95 is autocannon's `p97_5` bucket (the closest it reports).
Zero socket errors, zero timeouts, zero 5xx across all runs.

### Reading the numbers (what is, and is not, the database)

- A bare `SELECT 1` round-trip from this sandbox to the branch measured
  **p50 91 ms, p95 182 ms, max 800 ms** (20 samples). That is the network +
  0.25 CU floor per query, before any work.
- Every plan in §2 executes in **≤ 0.27 ms** of database time. The HTTP
  latency is therefore dominated by the **number of sequential round-trips per
  request** and by compute queueing at 20 concurrent clients — not by a slow
  query plan.
- `/me/dashboard` is the clear outlier (p50 3.7 s, p95 7.0 s, 4.7 req/s): its
  handler issues ~10 sequential Prisma calls (context membership → profile →
  enrollments → lecture groupBy → attendance groupBy → assignments list+count
  → live sessions → exam templates → attempts). In a same-region deployment
  (fra1 → eu-central-1) the per-round-trip cost is far lower, but the shape
  remains: a chatty handler is the latency risk, not the SQL.
- Login is 498 ms p50 — dominated by argon2 (CPU) + the round-trip, as
  expected. Refresh is chatty (session/user checks + token mint) at 1.5 s p50
  under 0.25 CU.

## 2. EXPLAIN (ANALYZE, BUFFERS) — the hot query set

22 queries captured from the live ORM calls (auth user lookup, membership
context, dashboard profile/enrollments/aggregates, assignments, live sessions,
notifications list + both counts, courses list + count, `/me/results`,
admin student list + count). All plans ran on the branch's real 46-user data.

| # | query (short) | top node | exec ms | plan ms | Seq Scan (relation: rows) |
|---|---|---|---:|---:|---|
| 1 | login user lookup | Limit | 0.04 | 0.10 | User: 1 |
| 2 | membership + institution context | Limit | 0.11 | 0.26 | Institution: 1, Membership: 1 |
| 3 | `/auth/me` user lookup | Limit | 0.06 | 0.10 | User: 1 |
| 4 | dashboard student profile | Limit | 0.10 | 0.31 | Membership: 53, StudentProfile: 1 |
| 5 | profile faculty | Seq Scan | 0.03 | 0.08 | Faculty: 1 |
| 6 | profile department | Seq Scan | 0.03 | 0.08 | Department: 1 |
| 7 | dashboard enrollments (offering→course→schedule) | Hash Join | 0.27 | 0.32 | Course: 0, Enrollment: 0 (index on CourseOffering) |
| 8 | lecture counts per offering | Aggregate | 0.03 | 0.08 | — (0 offerings in this context) |
| 9 | attendance groupBy | Aggregate | 0.06 | 0.10 | AttendanceRecord: 1 |
| 10 | pending assignments list | Limit | 0.03 | 0.08 | — |
| 11 | pending assignments count | Aggregate | 0.03 | 0.08 | — |
| 12 | upcoming live sessions | Limit | 0.03 | 0.09 | — |
| 13 | notifications list (20) | Limit | 0.09 | 0.11 | Notification: 18 |
| 14 | notifications total count | Aggregate | 0.08 | 0.10 | Notification: 18 |
| 15 | notifications unread count | Aggregate | 0.09 | 0.11 | Notification: 18 |
| 16 | courses list (20) | Limit | 0.07 | 0.09 | Course: 9 |
| 17 | course departments | Seq Scan | 0.04 | 0.13 | Department: 2 |
| 18 | course institutions | Seq Scan | 0.04 | 0.09 | Institution: 2 |
| 19 | courses count | Aggregate | 0.04 | 0.10 | Course: 9 |
| 20 | admin caller scope lookup | Limit | 0.04 | 0.11 | User: 1 |
| 21 | admin student list (institution-pinned) | Limit | 0.08 | 0.29 | User: 34, Membership: 10 |
| 22 | admin student count | Aggregate | 0.11 | 0.41 | User: 34, Membership: 10 |

Full plan JSON (all 22, with buffers) is reproducible with the script referenced
below; only the node/row summary is recorded here for readability.

### Index verdict: **none added — and here is the number**

The only sequential scans are on tables with **≤ 53 rows** (User 34,
Membership 10/53, Notification 18, Course 9, Department 2, Institution 2,
Faculty 1, AttendanceRecord 1, Enrollment 0 in this context). PostgreSQL's
planner chooses a seq scan because it is genuinely cheaper at this size; an
index would not be used. No plan shows a sequential scan on a table with
meaningful cardinality, so no migration was written and nothing was applied to
production. The honest lever for dashboard latency is query count/batching,
not an index (see NEXT).

Reproduce the capture + plans:

```bash
# branch URI is an env var, never written to a file that is committed
DATABASE_URL=… DIRECT_DATABASE_URL=… node /tmp/opencode/r380/explain.mjs
```

(The script prints only query text prefixes + node summaries; it never prints
the connection string.)

## 3. Branch lifecycle (timings)

| step | measurement |
|---|---|
| create branch from `main` | request accepted; endpoint present in the create response |
| endpoint ready | first poll `active` (~3 s) |
| `prisma migrate deploy` | 3 s; 9 migrations found; no pending |
| load + EXPLAIN window | ~25 min |
| cleanup | branch + endpoint deleted at the end of the round (recorded in the ledger) |

## Discarded runs (not used above)

- A first `notifications` run used the wrong path (`/api/v1/me/notifications`)
  → 150 × 404 at 150 req/s. The correct route is `/api/v1/notifications`.
- A first `refresh` run sent no cookie (the `#HttpOnly_` cookie-jar line was
  filtered out) → 100 × 401, which also exhausted the auth-route limiter and
  produced 429s afterwards. Both were harness defects; the server was
  restarted and the runs above are the clean ones.

## NEXT (measured, not fixed this round)

- `/me/dashboard` performs ~10 sequential queries; collapsing independent
  reads (`Promise.all`) or a single projection query is the next measurable
  win. It is a handler-shape change, not an index.
- Re-run this instrument from `fra1` (the production region) before quoting
  these latencies as user-visible numbers. The sandbox→eu-central-1 RTT
  (91 ms p50 per query) is not the production topology.
- `pg_stat_*` is empty on branches (runtime stats are not copied); this round
  used real `count(*)` + `EXPLAIN ANALYZE`, which is why the row counts above
  are the truth.
