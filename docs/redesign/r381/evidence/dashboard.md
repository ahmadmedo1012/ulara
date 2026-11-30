# Student dashboard fan-out

Local embedded PostgreSQL, seeded fixture accounts. No production load.
`profile-endpoints.mjs`: 40 sequential requests, one warm-up, SQL counted from
local Postgres statement log. `pg-latency-proxy.mjs`: 4 ms one-way packet delay.

| instrument | before | after |
|---|---:|---:|
| c=1, added 8 ms RTT, student median | 171.8 ms | 131.7 ms |
| same, p95 | 212.0 ms | 172.3 ms |
| same, p99 (40 samples, noisy) | 302.3 ms | 208.3 ms |
| SQL statements | 21 | 21 |
| c=1, proxy with no added latency, student median | 63.4 ms | 49.0 ms |
| c=20, direct DB, student p50 | 300 ms | 248 ms |
| same, student p99 | 512 ms | 524 ms |
| same, throughput | 60 req/s | 74 req/s |

All direct-DB load endpoints returned zero non-2xx and zero transport errors.
The 30% p99 target is NOT established at c=20. Unchanged teacher p99 varied
521 to 651 ms, showing host noise; do not compare this run to r380 as a controlled
performance regression. The justified improvement is fewer sequential waits
and the c=1 remote-latency result, not a claimed production p99 improvement.

Eight independent route reads now start together. Exam attempts still wait for
the template IDs. `dashboard-fanout.test.ts` holds all eight on a shared barrier,
checks all start before release, pins the attempt dependency and checks response
shape. Existing dashboard/calendar/exam selector suites: 116 tests total pass.
No predicates, scope, payload or migrations changed.

JSON files alongside this note contain the before/after readings. The proxy
adds latency per TCP chunk, not a complete remote-DB model. Statement logging
is off for direct c=20 measurements. It is enabled only on the local fixture DB
for statement counting, then reset to none.
