#!/usr/bin/env bash
# 0: the commits ship the same inputs; 1: a deploy is needed; >1: git error.
set -euo pipefail
if [[ $# != 2 ]]; then echo 'usage: deploy-input-diff.sh FROM TO' >&2; exit 2; fi
if git diff --quiet "$1" "$2" -- backend frontend api shared vercel.json \
  ':!frontend/tests' ':!backend/tests' ':!backend/scripts' \
  ':!frontend/playwright.config.ts' ':!frontend/vitest.config.ts' \
  ':!backend/vitest*.config.ts' ':!*.md'; then
  git diff --quiet "$1" "$2" -- .vercelignore .github/workflows/deploy.yml \
    scripts/deploy-input-diff.sh scripts/vercel-build.sh package.json package-lock.json \
    backend/scripts/generate-openapi.ts backend/tests/contract/snapshot.json
else
  exit "$?"
fi
