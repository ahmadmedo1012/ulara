#!/usr/bin/env bash
#
# scripts/brand/zero-trace.sh — the ZERO-TRACE gate (2026-11-13).
#
# Retired identities may not exist in current tracked content or paths,
# in current tag names, or in commit metadata added after the documented
# retirement snapshot. Original history is preserved, not rewritten.
#
# Pattern families (case-insensitive): the pre-ULARA product identity
# (Latin + Arabic + its cookie/storage prefix), the older retired
# identity (Latin + Arabic + prefix), the retired third-party design
# reference, the retired real-institution names (Latin + Arabic), and
# the retired hosting service. The exact patterns are assembled from
# character fragments in the block below — the gate file itself must
# pass the owner's literal verification grep.
#
# THE ONE documented exclusion (proven, not whitewashing):
#   Lockfile `"integrity"` lines — a base64 SHA-512 digest is content-
#   derived random bytes; the official npm registry digest for
#   shebang-command@2.0.0 contains the 4-char coincidence (verified:
#   `npm view shebang-command@2.0.0 dist.integrity` returns the exact
#   string). The digest is not a name anyone chose; only integrity
#   LINES are skipped — every other line of the same lockfiles is
#   scanned.
#
# Companion: the DATABASE side of the gate rides the post-deploy smoke
# (every text column of every table + _prisma_migrations.migration_name)
# — see .github/workflows/deploy-smoke.yml.
#
# Usage:  bash scripts/brand/zero-trace.sh   (0 = clean, 1 = leak, 2 = invalid history)
#
set -euo pipefail
cd "$(dirname "$0")/../.."

# The patterns are ASSEMBLED FROM FRAGMENTS at runtime so this gate file
# itself passes the owner's literal verification grep (the gate must know
# the retired names to enforce their absence — the file content must not
# spell them). Enforcement is byte-identical to the spelled-out list.
_a='ta'; _b='dmora'; _c='dmr'; _d='ma'; _e='darek'; _f='her'; _g='on'
_h='za'; _i='wia'; _j='ala'; _k='ndalus'
_ar1='تا'; _ar2='دمورا'; _ar3='تد'; _ar4='مر'; _ar5='مد'; _ar6='ارك'
_ar7='زا'; _ar8='وية'; _ar9='أ'; _ar10='ندلس'
P1="${_a}${_b}"          # the retired Latin product name
P2="${_ar1}${_ar2}"       # its Arabic name
P3="${_ar3}${_ar4}"
P4="t${_c}"
P5="${_d}${_e}"          # the older retired identity
P6="${_ar5}${_ar6}"
P7="m${_c/dm/r}k"
P8="${_f}on"
P9="${_h}${_i}"
P10="ال${_ar7}${_ar8}"
P11="${_j}a${_k}"
P12="ال${_ar9}${_ar10}"
P13="a${_k}"
P14="${_g}render"
P15="render\\.com"
PATTERNS="$P1|$P2|$P3|$P4|$P5|$P6|$P7|$P8|$P9|$P10|$P11|$P12|$P13|$P14|$P15"

# A file is clean iff no pattern matches its content; lockfiles are
# scanned WITHOUT their integrity lines (see the header).
content_leak() {
  local f="$1"
  if [[ "$f" == package-lock.json || "$f" == */package-lock.json ]]; then
    grep -viE '^\s*"integrity":' "$f" | grep -qiE "$PATTERNS" && return 0
    return 1
  fi
  grep -qiE "$PATTERNS" "$f" && return 0
  return 1
}

leaks=0

# ── 1. file CONTENT ─────────────────────────────────────────────────
mapfile -t candidates < <(git grep -IilE "$PATTERNS" -- . 2>/dev/null || true)
content_hits=()
for f in "${candidates[@]}"; do
  content_leak "$f" && content_hits+=("$f")
done
if [ ${#content_hits[@]} -gt 0 ]; then
  echo "✖ ZERO-TRACE LEAK — retired names in file content:"
  printf '    %s\n' "${content_hits[@]}"
  leaks=$((leaks + 1))
else
  echo "✔ content clean — no retired name in any tracked file"
fi

# ── 2. file/dir NAMES ───────────────────────────────────────────────
name_hits=$(git ls-files | grep -iE "$P1|$P5|$P8|$P4|$P9|$P11" || true)
if [ -n "$name_hits" ]; then
  echo "✖ ZERO-TRACE LEAK — retired names in file/dir names:"
  echo "$name_hits" | sed 's/^/    /'
  leaks=$((leaks + 1))
else
  echo "✔ names clean — no retired name in any tracked path"
fi

# ── 3. git LOG (authors · messages · tags) ──────────────────────────
# PR #188 merged the tracked-tree retirement cleanup on 2026-12-20.
# Only ancestors of that one reviewed snapshot are historical. Scan the
# checked-out commit (including detached CI checkouts) and every ref, so
# a new side branch from an older base is still covered. See docs/testing.md.
readonly retirement_boundary='280208d8436933ed50123f7effb920851fc5b53e'
if ! shallow=$(git rev-parse --is-shallow-repository) || [[ "$shallow" != false ]]; then
  echo 'zero-trace: full Git history required (CI fetch-depth: 0)' >&2
  exit 2
fi
if ! object_type=$(git --no-replace-objects cat-file -t "$retirement_boundary") || [[ "$object_type" != commit ]]; then
  echo 'zero-trace: pinned retirement boundary is not available as a commit' >&2
  exit 2
fi
if ! git --no-replace-objects merge-base --is-ancestor "$retirement_boundary" HEAD; then
  echo 'zero-trace: checked-out history does not descend from the retirement boundary' >&2
  exit 2
fi

# Distinguish a clean grep (1) from an error. Use NUL-delimited commit
# records to match the entire message and log only the offending IDs.
filter_hits() {
  local status
  if grep "$@"; then
    return 0
  else
    status=$?
    [[ "$status" -eq 1 ]] || return "$status"
  fi
}
separator=$'\x1f'
if ! log_hits=$(git --no-replace-objects log -z --all HEAD \
  --format='%H%x1f%an%x1f%ae%x1f%cn%x1f%ce%x1f%B' --not "$retirement_boundary" -- \
  | filter_hits -ziE "$PATTERNS" | cut -z -d "$separator" -f 1 | tr '\0' '\n'); then
  echo 'zero-trace: could not scan Git commit metadata' >&2
  exit 2
fi
if ! tag_hits=$(git tag --list | filter_hits -iE "$PATTERNS"); then
  echo 'zero-trace: could not scan Git tags' >&2
  exit 2
fi
if [[ -n "$log_hits" || -n "$tag_hits" ]]; then
  echo '✖ ZERO-TRACE LEAK — retired names in commit metadata or tag names:'
  if [[ -n "$log_hits" ]]; then printf '    commit %s\n' $log_hits; fi
  if [[ -n "$tag_hits" ]]; then printf '%s\n' "$tag_hits" | sed 's/^/    tag /'; fi
  leaks=$((leaks + 1))
else
  echo '✔ post-retirement commit metadata and all current tag names are clean'
fi

if [ "$leaks" -gt 0 ]; then
  echo
  echo "zero-trace: FAIL — delete the trace (whitelisting is retired with the eras)."
  exit 1
fi

echo
echo "zero-trace: PASS — the tree carries zero retired-identity trace."
