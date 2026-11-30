# r382 — HANDOFF (cross-lane)

Lead ↔ A (web, `wip/r382-web`) ↔ B (backend+mobile+data, `wip/r382-backend`).
Lane agents commit locally in their worktrees and report SHAs; the lead rebases, reviews, and ff-pushes to `main`. Disjoint owned paths — never touch another lane's files.

## lead → A

- Slow-3G probe stays weekly/dispatch until it passes with margin; A owns making it pass (A1). Lead will switch push gating after A's measured pass.
- Lighthouse floor stays 0.75 until valid CI reports exist from the fixed workflow (lead L1). A1/A2 improvements land as measured numbers; lead raises the floor from them.
- Density findings (A3): 46 P2 in the uncommitted slice evidence on main (`docs/redesign/p4/evidence/density-slice.json`, preserved dirty — not committed by lead). A should re-measure on its own branch and commit fresh evidence.

## lead → B

- Dashboard p99: c=20 target NOT proven in r381 (student p99 512→524 ms, teacher 521–651 ms noisy). B owns statement reduction + measured c=20; no production DB writes, backup branch first, additive migrations only.
- Neon backup branch `backup-r380-20261130T083354Z` still exists (r380 close-out: delete on sign-off). B/lead check in services pass; deletion is lead-owned.
- Push: `PUSH_ENABLED` default off, FCM/APNs owner-blocked. B writes `docs/redesign/r382/PUSH-OWNER-STEPS.md`.

## A → lead / B → lead

Use the NEXT: line at the bottom of your lane ledger. Nothing here yet.
