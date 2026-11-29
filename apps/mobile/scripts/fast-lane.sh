#!/usr/bin/env bash
# apps/mobile/scripts/fast-lane.sh — r371 (item 1): Lane A, locally.
#
# WHY: mobile.yml runs on push to main, on pull requests and on manual
# dispatch — a push to a WORKING branch (r369/…, r371/…) gets no mobile
# signal at all, so a red typecheck/export/budget could sit in the tree
# for days and only surface after merge. This script is the
# `mobile-gates` job, with one PASS/FAIL line per gate and the measured
# bundle MB, so a branch owner gets the same verdict before pushing —
# with NO gate weakened and no threshold restated: the numbers stay in
# .github/workflows/mobile.yml, and this script reproduces them.
#
# Usage:
#   bash apps/mobile/scripts/fast-lane.sh            # all gates
#   bash apps/mobile/scripts/fast-lane.sh --tests    # jest only (fast loop)
#   SKIP_EXPORT=1 bash apps/mobile/scripts/fast-lane.sh
# Exit code: 0 only when every gate passed.
set -u

HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$HERE/.." || exit 1   # apps/mobile

ONLY_TESTS=0
[ "${1:-}" = "--tests" ] && ONLY_TESTS=1

FAIL=0
FAILED=""
START_ALL=$(date +%s)

pass() { printf 'PASS  %-24s %s\n' "$1" "${2:-}"; }
fail() {
  printf 'FAIL  %-24s %s\n' "$1" "${2:-}"
  FAIL=1
  FAILED="$FAILED $1"
}

# run <gate-name> <command...> — capture output, print one line, keep the log.
run() {
  name="$1"; shift
  log="/tmp/fast-lane-$name.log"
  t0=$(date +%s)
  if "$@" >"$log" 2>&1; then
    pass "$name" "$(( $(date +%s) - t0 ))s"
    return 0
  fi
  # The tail is the evidence a reader needs; the full log is kept.
  printf '      -> %s\n' "$(grep -E 'error|Error|failed|✖' "$log" | head -3 | tr '\n' ' ' | cut -c1-220)"
  fail "$name" "log: $log"
  return 1
}

if [ "$ONLY_TESTS" -eq 0 ]; then
  run typecheck       npm run typecheck
  # expo lint runs eslint with --cache=true into .expo/cache/eslint (r371
  # measured: that flag is in `expo lint`'s own args). A cache written
  # while node_modules was mid-install replays stale "unresolved module"
  # errors forever — 7 phantom errors on src/design/fonts.ts in this
  # session, while the same file linted clean. A CI runner is always
  # cold; clearing the cache is what makes the local run match it.
  rm -rf .expo/cache/eslint
  run lint            npx expo lint -- --max-warnings 999
  run contract-check  npm run contract-check
  run tokens-check    npm run tokens:check

  # Generated OpenAPI types: regenerate, then diff (mobile.yml step 4).
  if npm run api:types >/tmp/fast-lane-api-types.log 2>&1 \
     && git -C "$HERE/../.." diff --quiet -- apps/mobile/src/api/schema.generated.ts; then
    pass api-types-drift "no drift"
  else
    fail api-types-drift "run: npm run api:types, then commit src/api/schema.generated.ts"
  fi
fi

run jest  npm test -- --ci

if [ "$ONLY_TESTS" -eq 0 ] && [ "${SKIP_EXPORT:-0}" != "1" ]; then
  ANDROID_DIR="${FAST_LANE_ANDROID_DIR:-/tmp/fast-lane-export-android}"
  IOS_DIR="${FAST_LANE_IOS_DIR:-/tmp/fast-lane-export-ios}"
  rm -rf "$ANDROID_DIR" "$IOS_DIR"
  run export-android npx expo export --platform android --output-dir "$ANDROID_DIR"
  run export-ios     npx expo export --platform ios     --output-dir "$IOS_DIR"

  budget_ok=1
  for p in android ios; do
    if [ "$p" = android ]; then dir="$ANDROID_DIR"; else dir="$IOS_DIR"; fi
    size=$(du -sb "$dir"/_expo/static/js/"$p"/* 2>/dev/null | awk '{s+=$1} END {print s+0}')
    files=$(find "$dir"/_expo/static/js/"$p" -type f 2>/dev/null | wc -l)
    if [ "$files" -eq 0 ]; then
      fail "bundle-$p" "no chunks exported (layout changed?)"
      budget_ok=0
      continue
    fi
    mb=$(awk "BEGIN {printf \"%.2f\", $size / 1048576}")
    if awk "BEGIN {exit !($mb > 8)}"; then
      fail "bundle-$p" "$mb MB / 8.00 (${files} chunks)"
      budget_ok=0
    else
      pass "bundle-$p" "$mb MB / 8.00 (${files} chunks)"
    fi
  done
  [ "$budget_ok" -eq 0 ] && FAIL=1
fi

echo "-----------------------------------------------"
if [ "$FAIL" -eq 0 ]; then
  echo "FAST LANE PASS — $(( $(date +%s) - START_ALL ))s"
  exit 0
fi
echo "FAST LANE FAIL —$FAILED"
exit 1
