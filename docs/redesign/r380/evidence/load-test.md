# r380 — local load test (measured)

Instrument: `autocannon@7`, 20 connections, 10 s per endpoint, harness
`scripts/loadtest/run.mjs` (refuses any non-localhost base). Target: the backend
from this tree on `localhost:4000` (tsx, single process, `NODE_ENV` dev) against
the embedded PostgreSQL (`tools/boot-pg.sh`, :5433) seeded with `db:seed`.
Never aimed at production or Neon. Host: 1 vCPU sandbox, harness and server on the same box,
so numbers are relative capacity, not production latency. Raw: `evidence/load-test.json`.

The global limiter is 1000 req / 15 min / IP (`trust proxy 1`), so the harness rotates
`X-Forwarded-For` per request; otherwise it measures the limiter, not the handlers.

| endpoint | req/s | p50 ms | p97.5 ms | p99 ms | 2xx | non-2xx |
|---|---|---|---|---|---|---|
| GET /status | 3414 | 6 | 20 | 33 | 20000 | 14141 |
| GET /courses | 391 | 47 | 86 | 104 | 3908 | 0 |
| GET /me/dashboard (student) | 101 | 193 | 267 | 283 | 1007 | 0 |
| GET /me/results (student) | 194 | 100 | 136 | 151 | 2138 | 0 |
| GET /me/notifications | 511 | 37 | 66 | 93 | 5106 | 0 |
| GET /teacher dashboard | 75 | 261 | 365 | 393 | 749 | 0 |

Reading it:
- `/status` answers 2xx for exactly 20000 requests then 429: it carries its own
  tighter limiter (by design, see `status.routes.ts`), so its rps is a limiter figure.
- Authed handlers: 0 non-2xx, 0 errors on all five. Slowest are the two dashboards
  (`/me/dashboard` p99 283 ms, teacher dashboard p99 393 ms at 20 concurrent
  connections) — they fan out several queries per request; no production slow query was
  measured (Neon `pg_stat_*` empty), so no index change is made from this.

NEXT: re-run against a Neon branch copy needs the Neon token (not held here); owner or lead with the token can point `LOAD_BASE` at a local backend wired to a branch URL.
