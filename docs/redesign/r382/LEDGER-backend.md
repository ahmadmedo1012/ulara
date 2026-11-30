# r382 LEDGER — BACKEND + MOBILE + DATA (sub-agent B)

Every line carries a SHA, run id or measured number. Claims without
measurements are marked as such. Worktree: `/home/rh2011/wt/r382-backend`,
branch `wip/r382-backend`, base `c2736469`.

## B1 — dashboard latency

Landed (round 2): `GET /me/dashboard` flattened nested relation selects →
flat selects + JS reuse of the enrollment-derived course map (all 8 fan-out
root calls + the dependent attempt call unchanged, response byte-identical).
Evidence: `evidence/b1-{profile,load}-after.json` + `b1-after.md`.
- Statements per request (same PG-log instrument): **21 → 17** (−19%),
  reproduced 3× (teacher 26 / results 7 controls unchanged).
- `GET /me/dashboard` JSON before/after on the seed DB: **byte-identical**
  (1035 B). Suites: dashboard-fanout 1/1, dashboard-logic 83/83,
  student-agenda-exams 15/15, me-calendar 17/17; backend tsc exit 0.
- Load (run.mjs, c=20): p50 27→26, p99 32→32–33, 716→~742 rps. The
  **≥30% p99 target is NOT met on this box** — it ran at load-avg 4.4–9.1
  with parallel agents + the PG logging every statement (box note in
  `b1-after.md`). Statement cut is real and measured; p99 needs a quiet
  re-measure (NEXT, owner-owed).
- EXPLAIN on the local :5434 copy: every fan-out statement ≤0.5ms, index /
  aggregate plans only → **no index migration** proposed (brief rule).

## B2 — authorization / input / rate limits / refresh / error shapes

(pending)

## B3 — push e2e (code-complete, delivery owner-blocked)

(pending)

## B4 — D01 device diagnostics + emulator soak (beyond code)

(pending)

## B5 — mobile UI (emulator matrix, honest parity)

(pending)

## B6 — data integrity (seed/demo vs production, orphans, timezone)

(pending)

## NEXT (owed to owner / lead)

(pending)
