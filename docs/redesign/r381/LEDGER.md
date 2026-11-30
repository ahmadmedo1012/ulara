# r381 — ledger

Every line carries a SHA, run id or measured number.

| # | item | evidence |
|---|---|---|
| 1 | Item 9: TEXT_CLIPPED at 320px on the notifications row (10 findings, 5 roles, one cause: the trailing control squeezed the text column to 51px). Control now drops under the text at 400px and below (`notifications.css`) | before: run `46470757767` artifacts (p4-sweep-full-*); after: local sweep cell `/student/alerts` @320 light shows 0 TEXT_CLIPPED, 58 notification unit tests pass; CI run id added on push |
| 2 | Student dashboard: 8 independent reads start together, attempt IDs remain dependent | local c=1 +8ms RTT median 171.8 to 131.7 ms, p95 212 to 172.3 ms, 21 SQL statements unchanged; 116 tests pass. c=20 p99 target remains open, see evidence/dashboard.md |
| 3 | Lighthouse report upload repaired | run 46476059092 succeeded but hidden-directory default excluded .lighthouseci, so no artifact was uploaded. Set include-hidden-files: true; rerun after push |
