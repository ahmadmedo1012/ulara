# r381 — ledger

Every line carries a SHA, run id or measured number.

| # | item | evidence |
|---|---|---|
| 1 | Item 9: TEXT_CLIPPED at 320px on the notifications row (10 findings, 5 roles, one cause: the trailing control squeezed the text column to 51px). Control now drops under the text at 400px and below (`notifications.css`) | before: run `46470757767` artifacts (p4-sweep-full-*); after: local sweep cell `/student/alerts` @320 light shows 0 TEXT_CLIPPED, 58 notification unit tests pass; CI run id added on push |
