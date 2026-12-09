#!/usr/bin/env bash
# ═════════════════════════════════════════════════════════════════════
# verify.sh — R337 the ONE local gate set every agent runs before push.
#
# The R335/R336 lesson, twice: agents merged section work without running
# the whole gate set locally and main went red (bundle 776.2 > 776, stale
# .sl-scan pin, E2E mount flake, ubuntu-26.04 chromium). This script is
# the contract: it must be green before anything reaches main.
#
# Usage:
#   bash scripts/verify.sh              # full set (what CI runs)
#   bash scripts/verify.sh --fast       # tsc + vitest + bundle + stylelint/CSS
#                                       # ratchet + logo + axe a11y (~9 min on 2
#                                       # cores; the a11y matrix is 24 cells)
#   bash scripts/verify.sh --specs r305-shell-ds   # e2e scope (file stem)
#
# Exit 0 = all green. Any failure prints the failing gate's tail.
# ═════════════════════════════════════════════════════════════════════
set -uo pipefail
cd "$(dirname "$0")/.."

FAST=0
SPECS=""
while [[ $# -gt 0 ]]; do
  case "$1" in
    --fast) FAST=1 ;;
    --specs) SPECS="$2"; shift ;;
    *) echo "unknown flag: $1"; exit 2 ;;
  esac
  shift
done

FAIL=0
step() { printf '\n\033[1m▶ %s\033[0m\n' "$1"; }
fail() { printf '\033[31m✗ FAIL: %s\033[0m\n' "$1"; FAIL=1; }
ok()   { printf '\033[32m✓ %s\033[0m\n' "$1"; }

# 1. typecheck (frontend tests tree included — CI runs the same)
step "tsc (frontend)"
if (cd frontend && npx tsc --noEmit -p tsconfig.json); then ok "tsc"; else fail "tsc"; fi

# 2. unit tests
step "vitest (frontend unit)"
# TZ=UTC matches the package.json test script and CI (`npm --prefix
# frontend run test`): the datetime-local specs are timezone-sensitive, so
# an unpinned local gate went red on any non-UTC contributor machine while
# CI stayed green.
if (cd frontend && TZ=UTC npx vitest run > /tmp/verify-vitest.log 2>&1); then
  ok "vitest $(grep -oE '[0-9]+ passed' /tmp/verify-vitest.log | tail -1)"
else
  fail "vitest"; grep -E "FAIL|Tests " /tmp/verify-vitest.log | tail -10
fi

# 3. build + bundle gate (the ceiling that broke main once)
step "vite build + bundle-size gate"
if (cd frontend && npx vite build > /tmp/verify-build.log 2>&1 && node ../scripts/check-bundle-size.mjs); then
  ok "bundle gate"
else
  fail "build/bundle"; tail -5 /tmp/verify-build.log
fi

# 3.5 CSS ratchet gate (R339 T-30 — stylelint errors + !important /
#     raw-z-index / raw-hex counts vs the committed baseline; runs in
#     BOTH modes, ~15s warm: npx-cached stylelint + a node counter)
step "stylelint + CSS ratchet gate"
if bash scripts/gates/stylelint-gate.sh > /tmp/verify-cssgate.log 2>&1; then
  ok "css ratchet $(grep -oE 'importantDeclarations[^,}]*' /tmp/verify-cssgate.log | head -1 | tr -d '"')"
else
  fail "css ratchet"; tail -8 /tmp/verify-cssgate.log
fi

# 3.6 logo gate (ULARA Ω 1-C — the mark's single-source-of-truth law:
#     no hand-copied arch path, no MARK_* import outside the brand
#     system; dependency-free, <1s)
step "logo single-source gate"
if bash scripts/brand/logo-gate.sh > /tmp/verify-logogate.log 2>&1; then
  ok "logo gate"
else
  fail "logo gate"; tail -8 /tmp/verify-logogate.log
fi

# 3.7 axe a11y gate (ULARA Ω §7 — the "axe a11y serious/critical" row's
#     instrument: the real axe-core bundle against the rendered public
#     pages / · /auth · /404 × light/dark × 390/1280, RTL. Self-contained
#     like footer-overlap.mjs: boots its own Vite on :5182 and kills the
#     process group on exit. Ratcheted against scripts/brand/
#     a11y-baseline.json (the floor only tightens); exit 1 = regression,
#     exit 2 = infra — kept distinct from a11y failures)
step "axe a11y gate (serious/critical)"
if node scripts/brand/a11y-gate.mjs > /tmp/verify-a11ygate.log 2>&1; then
  ok "a11y gate $(grep -oE '[0-9]+ serious/critical[^·]*' /tmp/verify-a11ygate.log | tail -1)"
else
  fail "a11y gate"; tail -12 /tmp/verify-a11ygate.log
fi

if [[ $FAST -eq 1 ]]; then
  step "--fast mode: stopping here"
  [[ $FAIL -eq 0 ]] && echo "verify.sh: FAST PASS" || echo "verify.sh: FAIL"
  exit $FAIL
fi

# 4. design gates (all dependency-free, same as CI's design-gates job)
step "design gates (tokens, icons, motion, colors, raw-css, csp, parity)"
for g in "node scripts/tokens/build.mjs --check" "bash scripts/check-icons.sh" \
         "bash scripts/check-motion-tokens.sh" "node scripts/check-life.mjs" \
         "bash scripts/check-csp-hash.sh" \
         "bash scripts/check-colors.sh --strict" \
         "bash scripts/check-raw-css.sh --strict"; do
  if $g > /tmp/verify-gate.log 2>&1; then ok "$g"; else fail "$g"; tail -6 /tmp/verify-gate.log; fi
done

# 5. lint
step "eslint (src trees)"
if npm run lint > /tmp/verify-lint.log 2>&1; then ok "lint"; else fail "lint"; tail -8 /tmp/verify-lint.log; fi

# 6. e2e — THE WHOLE SUITE by default: the same file list
#    `npm run test:e2e` runs and CI's three shards split. The old default ran
#    ONE spec (`r309-recovery`), so every other shipped spec — including the
#    pins landed last round (`guest-landing`, `r402-status-pulse`) — was never
#    executed by the belt and could rot unnoticed. `--specs a,b` still scopes
#    it to the touched files for a fast inner loop; nothing is skipped here.
#    The count on the ok line is read from THIS run, never copied from prose.
step "playwright e2e (hermetic — every shipped spec)"
E2E_ARGS=("tests/e2e")
if [[ -n "$SPECS" ]]; then
  E2E_ARGS=()
  for s in ${SPECS//,/ }; do E2E_ARGS+=("tests/e2e/${s}.e2e.ts"); done
fi
if (cd frontend && npx playwright test "${E2E_ARGS[@]}" --project=e2e > /tmp/verify-e2e.log 2>&1); then
  ok "e2e ($(grep -oE '[0-9]+ passed' /tmp/verify-e2e.log | tail -1), $(grep -oE '[0-9]+ skipped' /tmp/verify-e2e.log | tail -1); $(grep -oE '[0-9]+ (passed|skipped)' /tmp/verify-e2e.log | awk '{s+=$1} END {print s}') tests across $(ls frontend/tests/e2e/*.e2e.ts | wc -l) spec files)"
else
  fail "e2e"; grep -E "✘|failed|passed" /tmp/verify-e2e.log | tail -8
fi

echo ""
if [[ $FAIL -eq 0 ]]; then
  echo "verify.sh: ALL GREEN — safe to push"
else
  echo "verify.sh: FAILURES ABOVE — fix before pushing (rule 3)"
fi
exit $FAIL
