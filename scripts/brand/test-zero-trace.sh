#!/usr/bin/env bash
# Exercise the production gate against independent, deterministic Git graphs.
set -euo pipefail
source_gate="$(cd "$(dirname "$0")" && pwd)/zero-trace.sh"
scratch=$(mktemp -d)
trap 'rm -rf "$scratch"' EXIT
export GIT_AUTHOR_NAME='Fixture Author' GIT_AUTHOR_EMAIL='author@example.invalid'
export GIT_COMMITTER_NAME='Fixture Committer' GIT_COMMITTER_EMAIL='committer@example.invalid'
export GIT_AUTHOR_DATE='2026-01-01T00:00:00Z' GIT_COMMITTER_DATE='2026-01-01T00:00:00Z'
legacy='ta'; legacy+='dmora'

commit() { git -c commit.gpgsign=false commit -qm "$1" --allow-empty; }

pin_fixture() {
  # Rewrite only the fixture copy. The production gate takes no override.
  local test_boundary="$1" dest="$2/scripts/brand/zero-trace.sh"
  mkdir -p "$(dirname "$dest")"
  grep -qxE "readonly retirement_boundary='[0-9a-f]{40}'" "$source_gate"
  sed -E "s/^readonly retirement_boundary='[0-9a-f]{40}'$/readonly retirement_boundary='$test_boundary'/" "$source_gate" > "$dest"
}

fixture() {
  mkdir "$scratch/$1"
  cd "$scratch/$1"
  git init -q --initial-branch=main
  commit "old $legacy"
  root=$(git rev-parse HEAD)
  commit 'Retirement snapshot'
  boundary=$(git rev-parse HEAD)
  commit 'Clean release'
  pin_fixture "$boundary" "$PWD"
}

expect_gate() {
  local status=0 output
  output=$(bash scripts/brand/zero-trace.sh 2>&1) || status=$?
  if [[ "$status" != "$1" || "$output" != *"$2"* ]]; then
    printf 'Unexpected gate result in %s: %s\n%s\n' "$PWD" "$status" "$output" >&2
    exit 1
  fi
  printf 'PASS %s\n' "${PWD##*/}"
}

fixture prior-history
expect_gate 0 'zero-trace: PASS'

fixture post-boundary-subject
commit "new $legacy"
expect_gate 1 "commit $(git rev-parse HEAD)"

fixture post-boundary-body
commit "$(printf 'Clean subject\n\nbody mentions %s' "$legacy")"
expect_gate 1 "commit $(git rev-parse HEAD)"

fixture post-boundary-author
GIT_AUTHOR_NAME="$legacy" commit 'Clean subject'
expect_gate 1 "commit $(git rev-parse HEAD)"

fixture post-boundary-email
GIT_AUTHOR_EMAIL="$legacy@example.invalid" commit 'Clean subject'
expect_gate 1 "commit $(git rev-parse HEAD)"

fixture post-boundary-committer
GIT_COMMITTER_NAME="$legacy" commit 'Clean subject'
expect_gate 1 "commit $(git rev-parse HEAD)"

fixture new-ref-from-old-history
git switch -qc older-fork "$root"
commit "new branch $legacy"
side=$(git rev-parse HEAD)
git switch -q main
expect_gate 1 "commit $side"

fixture current-tag-on-old-commit
git tag "$legacy" "$root"
expect_gate 1 "tag $legacy"

fixture current-file-content
printf '%s\n' "$legacy" > tracked.txt
git add tracked.txt
expect_gate 1 'retired names in file content'

fixture current-path
touch "$legacy.txt"
git add "$legacy.txt"
expect_gate 1 'retired names in file/dir names'

fixture lockfile-integrity-only
printf '{\n  "integrity": "digest-%s"\n}\n' "$legacy" > package-lock.json
git add package-lock.json
expect_gate 0 'zero-trace: PASS'

fixture missing-boundary
pin_fixture 1111111111111111111111111111111111111111 "$PWD"
expect_gate 2 'boundary is not available'

fixture divergent-boundary
git switch -qc unrelated "$root"
commit 'unrelated boundary'
pin_fixture "$(git rev-parse HEAD)" "$PWD"
git switch -q main
expect_gate 2 'does not descend'

fixture shallow-boundary
git clone --quiet --depth 1 "file://$PWD" "$scratch/shallow-copy"
cd "$scratch/shallow-copy"
pin_fixture "$boundary" "$PWD"
expect_gate 2 'full Git history required'
