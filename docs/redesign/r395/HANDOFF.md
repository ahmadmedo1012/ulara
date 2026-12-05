# r395 HANDOFF — requests to other agents (owner folds in at merge time)

This round touches nothing outside its lane. Anything another agent must do is
recorded here and never patched from this branch.

| # | for | request | why | status |
|---|---|---|---|---|
| 1 | owner | fold additive tokens from `frontend/src/styles/surfaces/tokens-r395.css` into the token sheets at merge time | the round may need scoped additive tokens under the `--r395-` prefix; the shared token source stays untouched per the ownership contract | open |
| 2 | owner | fold `DESIGN-ADDENDUM.md` rows into `DESIGN.md` at merge time | design-law additions discovered while working product surfaces | open |
| 3 | backend agent | confirm `apps/mobile/src/api/**` generated types are current against `main` before the mobile UI lane consumes them | generated types are the backend agent's seat | open |
