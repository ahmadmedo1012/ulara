#!/usr/bin/env bash
# Local counterpart of mobile.yml's mobile-gates job. Export-only mode
# can resume a local check without treating previously skipped checks as passed.
set -u

case "${1:-}" in
  "") mode=full ;;
  --tests) mode=tests ;;
  --exports) mode=exports ;;
  --help|-h) printf 'Usage: %s [--tests | --exports]\nSKIP_EXPORT=1 runs source gates only.\n' "$0"; exit 0 ;;
  *) printf 'Unknown option: %s\n' "$1" >&2; exit 2 ;;
esac
if [ "$#" -gt 1 ] || { [ "$mode" = exports ] && [ "${SKIP_EXPORT:-0}" = 1 ]; }; then
  printf 'Choose one verification mode.\n' >&2
  exit 2
fi

HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$HERE/.." || exit 1
REPO="$(git rev-parse --show-toplevel)" || exit 1
RUN_DIR="$(mktemp -d "${TMPDIR:-/tmp}/ulara-mobile-fast.XXXXXXXX")" || exit 1
printf 'Logs and default exports: %s\n' "$RUN_DIR"

FAIL=0
FAILED=""
PARTIAL=0
START_ALL=$(date +%s)
pass() { printf 'PASS  %-24s %s\n' "$1" "${2:-}"; }
skip() { printf 'SKIP  %-24s %s\n' "$1" "$2"; PARTIAL=1; }
fail() {
  printf 'FAIL  %-24s %s\n' "$1" "${2:-}"
  FAIL=1
  FAILED="$FAILED $1"
}
run() {
  local name="$1" log t0 rc
  shift
  log="$RUN_DIR/$name.log"
  t0=$(date +%s)
  if "$@" >"$log" 2>&1; then
    pass "$name" "$(( $(date +%s) - t0 ))s"
    return 0
  else
    rc=$?
    tail -n 5 "$log" | sed 's/^/      /'
    fail "$name" "exit $rc; log: $log"
    return "$rc"
  fi
}

api_types_drift() {
  local path=apps/mobile/src/api/schema.generated.ts
  git -C "$REPO" show "HEAD:$path" > "$RUN_DIR/schema.committed.ts" || return
  npx --yes openapi-typescript@7.13.0 ../../docs/api/openapi.json --output "$RUN_DIR/schema.generated.ts" || return
  if ! cmp -s "$RUN_DIR/schema.generated.ts" "$RUN_DIR/schema.committed.ts" ||
     ! cmp -s "$RUN_DIR/schema.generated.ts" src/api/schema.generated.ts; then
    echo 'Generated types differ from HEAD or the worktree. Run npm run api:types and review the diff.'
    return 1
  fi
}

if [ "$mode" = full ]; then
  run typecheck npm run typecheck
  # `expo lint` reuses cached resolution errors after an interrupted install.
  rm -rf .expo/cache/eslint
  run lint npx expo lint -- --max-warnings 999
  run contract-check npm run contract-check
  run script-fixtures node --test scripts/contract-check.test.mjs scripts/fast-lane.test.mjs
  run tokens-check npm run tokens:check
  run api-types-drift api_types_drift
else
  skip source-checks "requested mode: $mode"
fi

if [ "$mode" != exports ]; then
  run jest npm test -- --ci
else
  skip jest "requested mode: $mode"
fi

prepare_export_dir() {
  local path=$1
  # Preserve explicit output path support without deleting arbitrary paths
  # or letting leftovers from a previous run count as a successful export.
  if [ -e "$path" ] || [ -L "$path" ]; then
    echo "Export destination already exists; choose a fresh path: $path"
    return 1
  fi
  mkdir -p -- "$(dirname -- "$path")"
}

check_bundle() {
  local platform=$1 dir=$2 files size=0 bytes chunk
  local -a chunks
  shopt -s nullglob
  chunks=("$dir"/_expo/static/js/"$platform"/*)
  shopt -u nullglob
  files=${#chunks[@]}
  if [ "$files" -eq 0 ]; then
    echo "No exported $platform chunks; cannot measure the bundle budget."
    return 1
  fi
  for chunk in "${chunks[@]}"; do
    if [ ! -f "$chunk" ]; then
      echo "Unexpected export entry: $chunk"
      return 1
    fi
    bytes=$(wc -c < "$chunk") || return
    size=$((size + bytes))
  done
  # Keep the same 8 MiB budget; compare bytes before rounding output.
  printf '%s: %s bytes / 8388608 (%s chunks)\n' "$platform" "$size" "$files"
  [ "$size" -gt 0 ] && [ "$size" -le 8388608 ]
}

if [ "$mode" = tests ] || [ "${SKIP_EXPORT:-0}" = 1 ]; then
  skip android-ios-exports "requested mode: $mode (SKIP_EXPORT=${SKIP_EXPORT:-0})"
else
  android_dir="${FAST_LANE_ANDROID_DIR:-$RUN_DIR/android}"
  ios_dir="${FAST_LANE_IOS_DIR:-$RUN_DIR/ios}"
  for platform in android ios; do
    if [ "$platform" = android ]; then dir="$android_dir"; else dir="$ios_dir"; fi
    if run "prepare-$platform" prepare_export_dir "$dir" &&
       run "export-$platform" npx expo export --platform "$platform" --output-dir "$dir"; then
      run "bundle-$platform" check_bundle "$platform" "$dir"
      sed 's/^/      /' "$RUN_DIR/bundle-$platform.log"
    else
      skip "bundle-$platform" "export did not complete"
    fi
  done
fi

echo '-----------------------------------------------'
if [ "$FAIL" -ne 0 ]; then
  echo "FAST LANE FAIL —$FAILED"
  exit 1
fi
if [ "$PARTIAL" -eq 1 ]; then
  echo "FAST LANE PARTIAL PASS — selected checks only ($(( $(date +%s) - START_ALL ))s)"
else
  echo "FAST LANE PASS — $(( $(date +%s) - START_ALL ))s"
fi
