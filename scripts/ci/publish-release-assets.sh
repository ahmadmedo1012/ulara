#!/usr/bin/env bash
# publish-release-assets.sh TAG FILE...
#
# Replaces the files of an existing rolling release without ever leaving it
# empty. `gh release upload --clobber` deletes first and uploads second, so one
# failed request loses the download (2027-01-01: HTTP 500 on a delete emptied
# sidestore-latest). Here every new file is uploaded under a temporary name
# first; the old file is removed only after all of them are in place, and each
# swap is a delete plus a rename, both retried.
#
# Needs GH_TOKEN (contents: write) and GITHUB_REPOSITORY.
set -euo pipefail

TAG="$1"
shift
[ "$#" -gt 0 ] || { echo "no files to publish" >&2; exit 2; }
REPO="${GITHUB_REPOSITORY:?}"
PREFIX="next-${GITHUB_RUN_ID:-local}-${GITHUB_RUN_ATTEMPT:-1}-"
PAUSE="${PUBLISH_RETRY_SECONDS:-5}"
ATTEMPTS=5

STAGE="$(mktemp -d)"
trap 'rm -rf "$STAGE"' EXIT

RELEASE_ID="$(gh api "repos/$REPO/releases/tags/$TAG" --jq .id)"

# "id size state name" of every asset on the release.
listing() {
  gh api "repos/$REPO/releases/$RELEASE_ID/assets?per_page=100" --jq '.[] | "\(.id) \(.size) \(.state) \(.name)"'
}
id_of() { listing | awk -v n="$1" '$4 == n { print $1 }'; }
complete() { listing | awk -v n="$1" -v s="$2" '$4 == n && $2 == s && $3 == "uploaded" { f = 1 } END { exit !f }'; }

remove() { # name; gone is success, whatever the DELETE answered
  local i id
  for ((i = 1; i <= ATTEMPTS; i++)); do
    id="$(id_of "$1")" || { sleep "$PAUSE"; continue; }
    [ -z "$id" ] && return 0
    gh api -X DELETE "repos/$REPO/releases/assets/$id" >/dev/null && return 0
    sleep "$PAUSE"
  done
  return 1
}

# 1. Upload everything beside the current files. A failure here changes nothing users see.
for file in "$@"; do
  name="$(basename "$file")"
  temp="$PREFIX$name"
  size="$(wc -c <"$file" | tr -d ' ')"
  cp "$file" "$STAGE/$temp"
  ok=0
  for ((i = 1; i <= ATTEMPTS; i++)); do
    if gh release upload "$TAG" "$STAGE/$temp" --repo "$REPO" || complete "$temp" "$size"; then
      ok=1
      break
    fi
    remove "$temp" || true # a failed upload can leave a partial asset under the name
    sleep "$PAUSE"
  done
  if [ "$ok" != 1 ] || ! complete "$temp" "$size"; then
    echo "::error::upload of $name failed; the published files are unchanged" >&2
    exit 1
  fi
done

# 2. Swap each file in.
for file in "$@"; do
  name="$(basename "$file")"
  temp="$PREFIX$name"
  size="$(wc -c <"$file" | tr -d ' ')"
  # Never remove the old file unless its replacement is there (another run's
  # cleanup can take a temporary file).
  if ! complete "$temp" "$size"; then
    echo "::error::$temp is gone; the published $name is unchanged" >&2
    exit 1
  fi
  if ! remove "$name"; then
    echo "::error::could not remove the old $name; it is still published and the new one waits as $temp" >&2
    exit 1
  fi
  ok=0
  for ((i = 1; i <= ATTEMPTS; i++)); do
    id="$(id_of "$temp")" || id=""
    if [ -n "$id" ]; then
      gh api -X PATCH "repos/$REPO/releases/assets/$id" -f "name=$name" >/dev/null || true
    fi
    if complete "$name" "$size"; then
      ok=1
      break
    fi
    sleep "$PAUSE"
  done
  if [ "$ok" != 1 ]; then
    echo "::error::$name is not published: rename the asset $temp on release $TAG to $name" >&2
    exit 1
  fi
  echo "published $name ($size bytes)"
done

# 3. Temporary files left by earlier failed runs.
{ listing | awk '$4 ~ /^next-/ { print $4 }' | while read -r stale; do remove "$stale" || true; done; } || true
