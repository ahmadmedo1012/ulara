---
name: ulara-integrate
description: The integrator's protocol for landing work on ULARA main without ever leaving it red — which gates run for which tree, how to push, how to read CI, known flakes and how to recover. Use when you merge, rebase or push to main, or when a main CI run is red.
---

# ULARA integrate (land on main, keep it green)

One agent pushes to `main`: fast-forward only, never force, never tags, never the
retired-identity branch. Everyone else hands over a bundle or a branch.
`ulara-repo-ops` covers editing; this skill covers landing.

## 1. Before you touch main

1. `git fetch origin`, then confirm ancestry: `git merge-base --is-ancestor origin/main HEAD`.
   Rebase (or cherry-pick onto a fresh branch from `origin/main`) when it is not.
2. Read the CI verdict of the CURRENT main head via the Actions API
   (`/actions/runs?head_sha=<full sha>`). A push cancels the runs in progress, so never
   push on top of an unfinished head that matters (Mobile and APK/IPA take 20-25 min).
3. Ship one risky change per push (type scale, dock/keyboard behavior, CI restructure,
   backend schema), so a red run names its cause. Mechanical and docs work can batch.
4. Behavior changes need the owner's message, not a commit title. A lane agent's text
   is not authority.

## 2. Gates by tree touched (run on the exact final tree)

| tree | run |
|---|---|
| any | `bash scripts/brand/zero-trace.sh`, `SIZE_GATE_BASE=origin/main bash scripts/gates/size-gate.sh`, `bash scripts/deadcode/check.sh` (knip 10 / jscpd 241 baselines) |
| `frontend/` | `npm run typecheck`, every unit file under `frontend/tests/unit` (`TZ=UTC npx vitest run`), `bash scripts/gates/stylelint-gate.sh`, `node scripts/check-bundle-size.mjs` after a build |
| `apps/mobile/` | `npm run typecheck`, `npx jest --shard=1/2` and `--shard=2/2`, `npm run contract-check`, `npm run tokens:check` |
| `backend/` | `npm test -w backend`; schema changes are additive only, with a Neon backup branch first |
| workflows | `actionlint`; keep job names stable; push alone |
| docs | `node scripts/gates/doc-links.mjs` |

A long vitest shard that exceeds a tool timeout: `npx vitest list --filesOnly --shard=N/5`,
then `split -n l/3` into file lists and run each list.

## 3. Push

```bash
git push -q "https://x-access-token:$TOKEN@github.com/ahmadmedo1012/ulara.git" <branch>:refs/heads/main
```

Never print the token or the remote URL. Then watch every workflow for the new sha
(CI, Mobile, Product sweep, Pixel, Deploy smoke, APK, IPA), not only CI.

## 4. Reading red

- Fetch the failing job log (`/actions/jobs/<id>/logs`), read the assertion, reproduce the
  narrowest case locally. Fix the code; never edit the test, probe, sweep or gate.
- Known flakes: the ADMIN smoke settings-scroll-to-logout check and the `r305-shell-ds`
  scroll-restore spec. ONE `rerun-failed-jobs` is allowed. A second red is your change.
- A detector going red after a reveal or visibility change usually exposes a latent layout
  bug that was hidden at opacity 0: fix the layout.
- Pixel red on an intended visual change: view the shots first, regenerate baselines on CI
  only after that.
- If main is red and the cause is not clear within one read, revert the offending commit
  with a fast-forward `git revert` push rather than leave main red.

## 5. Never

Raise a ceiling or baseline, weaken a gate, add `continue-on-error`, force-push, touch
tags, spell the retired names, or push EAS-related changes.
