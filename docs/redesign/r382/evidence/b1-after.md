# B1 — student dashboard flatten (r382 round 2)

Change: `backend/src/http/routes/student-dashboard.routes.ts`, `/me/dashboard`
handler only. The 8 fan-out root calls + the dependent `examAttempt.findMany`
call are UNCHANGED (dashboard-fanout.test.ts pins them, incl. exact attempt
args). The nested relation selects Prisma compiled into separate IN-queries
were replaced by flat selects: assignment rows (3→1 stmt), live rows (3→1),
exam templates (3→1, faculty nesting kept). Course name/code are now read
from a `courseByOffering` map built from the enrollment rows the handler
already fetches (every assignment/live/template offering is a subset of the
student's active enrollments); live rows are re-shaped in JS to the exact
nested wire shape. No new models, no raw SQL, no scope change.

## Statements (profile-endpoints protocol, same PG-log regex)
- before: 21 (reproduced twice: 6.9ms and 7.6ms medians)
- after: 17 (two runs, both exactly 17; medians 9.7 / 6.7 — noisy box)
- teacher 26 / results 7 untouched (controls).

## Response identity
GET /me/dashboard JSON before vs after (same seed DB, same token flow):
BYTE-IDENTICAL (1035 bytes, `diff` empty). Seed rows exercise the
assignment-mapping path; live/exam mappings are tsc + mocked-suite covered
(fanout 1/1, logic 83/83, agenda 15/15, calendar 17/17).
NOTE: the seed student has 1 pending assignment, 0 live, 0 exam rows; the
live/exam mapping paths were idle in the live diff — covered by mocked
suites only.

## Load (same harness: run.mjs, autocannon c=20, 8s, localhost only)
- before: p50 27 / p99 32 / 716 rps (round-1 file; re-run: p50 27 / p99 32 / 710 rps)
- after: p50 26 / p99 32–33 / ~742 rps across 3 runs
- VERDICT: the ≥30% p99 target is NOT claimed. Statements fell 19% and
  throughput is within noise (+4%); p99 is unchanged on this box, which ran at
  load-average 4.4–9.1 (emulator + parallel agents) with the instrumented PG
  logging every statement. The statement cut is real (17 vs 21, 3x observed);
  a p99 win needs a quiet box re-measure — see LEDGER NEXT.

## EXPLAIN (local PG :5434, seed data)
All 8 fan-out statements execute in ≤0.5ms with index/aggregate plans
(enrollments 0.03ms, attendance groupBy 0.06ms, pending count 0.07ms,
rank count 0.02ms, examTemplate index scan 0.02ms). No seq-scan pathology
on this data → NO additive index migration is proposed.
