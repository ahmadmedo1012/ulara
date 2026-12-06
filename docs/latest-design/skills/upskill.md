# upskill — applied

Scope: this branch's own process — which skills/hooks would have saved the most time.
Method: the skill's study-then-propose loop, run on this session.

Proposals (not built — the skill asks the user to pick)
1. A queue-file hook that ticks `docs/latest-design/QUEUE.md` after each commit — the file was the
   only memory that survived a runner restart.
2. A `size-gate` pre-add hook for skill packs: the binary excludes had to be rebuilt by hand before
   the first skills commit.
3. A one-command "audit battery" (`rg` set for tap-targets, physical properties, reduced-motion,
   `will-change`) — it was retyped for every batch.

Status: applied as a study; proposals left for the owner (building them unasked would add tooling).
