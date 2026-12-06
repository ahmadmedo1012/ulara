#!/usr/bin/env bash
# verify-steps.sh — r397 R0 (brief v5 §1.3): the verify.sh gate set run
# STEPWISE — every step in its own process group (setsid) with its own
# log + pid file, one heavy job at a time, never sharing a group with a
# gate that kills its process group on exit (the axe gate killed the
# monolith run once — recorded in STATE.md).
# Usage: bash docs/redesign/r397/verify-steps.sh [step-name-filter]
set -u
ROOT="$(cd "$(dirname "$0")/../../.." && pwd)"
LOGDIR="$HOME/ulara-evidence/r397/logs"
mkdir -p "$LOGDIR"
FILTER="${1:-}"
cd "$ROOT" || exit 2

run_step() {
  local name="$1"; shift
  local slug; slug="$(echo "$name" | tr ' /+(),' '__' | tr -cd '[:alnum:]_-')"
  if [[ -n "$FILTER" && "$name" != *"$FILTER"* ]]; then return 0; fi
  echo "▶ $name"
  setsid bash -c "$*" > "$LOGDIR/$slug.log" 2>&1 &
  local pid=$!
  echo "$pid" > "$LOGDIR/$slug.pid"
  wait "$pid"; local rc=$?
  if [[ $rc -eq 0 ]]; then
    echo "  ✓ $name  (log: $LOGDIR/$slug.log)"
  else
    echo "  ✗ $name rc=$rc  (log: $LOGDIR/$slug.log)"
    tail -6 "$LOGDIR/$slug.log" | sed 's/^/    /'
  fi
  echo "$rc" >> "$LOGDIR/RESULTS.txt"
  return 0
}

: > "$LOGDIR/RESULTS.txt"
run_step "01-tsc"            'cd frontend && npx tsc --noEmit -p tsconfig.json'
run_step "02-vitest"         'cd frontend && TZ=UTC npx vitest run'
run_step "03-build-bundle"   'cd frontend && npx vite build && node ../scripts/check-bundle-size.mjs; rc=$?; git -C .. checkout -- frontend/src/data/apk-release.generated.ts; exit $rc'
run_step "04-stylelint"      'bash scripts/gates/stylelint-gate.sh'
run_step "05-logo"           'bash scripts/brand/logo-gate.sh'
run_step "06-axe-a11y"       'node scripts/brand/a11y-gate.mjs'
run_step "07a-tokens"        'node scripts/tokens/build.mjs --check'
run_step "07b-icons"         'bash scripts/check-icons.sh'
run_step "07c-motion"        'bash scripts/check-motion-tokens.sh'
run_step "07d-csp"           'bash scripts/check-csp-hash.sh'
run_step "07e-parity"        'node scripts/verify-parity-export.mjs'
run_step "07f-colors"        'bash scripts/check-colors.sh --strict'
run_step "07g-raw-css"       'bash scripts/check-raw-css.sh --strict'
run_step "08-eslint"         'npm run lint'
run_step "09-e2e-recovery"   'cd frontend && npx playwright test tests/e2e/r309-recovery.e2e.ts --project=e2e'

PASS=$(grep -c '^0$' "$LOGDIR/RESULTS.txt" || true)
FAIL=$(grep -vc '^0$' "$LOGDIR/RESULTS.txt" || true)
echo ""
echo "verify-steps: $PASS green · $FAIL red  (per-step logs in $LOGDIR)"
exit "$FAIL"
