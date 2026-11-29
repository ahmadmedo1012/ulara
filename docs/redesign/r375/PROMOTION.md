# r375 — promotion of the r369 line to main

Date: 2026-11-29. Mechanism: pure fast-forward, no history rewrite.

| ref | before | after |
|---|---|---|
| `main` | `770b5896` | `a1f45cdd` |
| archive branch (new, the old main) | none | `770b5896` |
| tag `r369-final-pre-promotion` | none | `a1f45cdd` |
| `r369/new-identity` | `a1f45cdd` | `a1f45cdd` (kept until the web round is integrated) |

Checks before the move, all on `a1f45cdd`: CI 12/12 (E2E 172/0, r305 105/0,
a11y PASS 0/0, 0 flaky), Size gate, deadcode, and the Mobile workflow with the
emulator smoke through all five roles. The old main was an ancestor of the new
head, so nothing was lost; the archive branch keeps the old tip addressable.

Note: the Size gate on the first push to main reported rule 3 (+40563KB vs the
old main) because that push carried every r369 to r373 docs round at once. Each
earlier push stayed under 5MB. The next push (base `a1f45cdd`) is measured
against the new tip.

## Rollback and re-promote (owner's say-so only)

```sh
git fetch origin
git push --force-with-lease=main:<current-main-sha> origin <archive-branch-ref>:refs/heads/main   # main back to 770b5896 (rewinds a published branch, so it needs the lease-guarded force)
git push origin r369-final-pre-promotion^{commit}:refs/heads/main                        # re-promote later (a fast-forward from the old tip)
```

The new line stays reachable at tag `r369-final-pre-promotion` and at branch
`r369/new-identity` during a rollback.

## Deleted after an ancestor check against the new main

`r371/mobile-app` (`ba9152ea`), `r372/mobile-runtime` (`4ddd951e`),
`r373/mobile-ci` (`54fb9939`), `resume-identity` (`a0c0343f`).
