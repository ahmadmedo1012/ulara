#!/usr/bin/env bash
# Wait until production serves what EXPECTED_COMMIT ships. A push that changes
# no deploy input creates no deployment, so the live build may legitimately be
# an older ancestor: the same decision deploy.yml takes (deploy-input-diff.sh).
set -euo pipefail
if [[ $# != 2 || ! $2 =~ ^[0-9a-f]{40}$ ]]; then
  echo 'usage: wait-for-deploy.sh API_BASE EXPECTED_COMMIT' >&2
  exit 2
fi
base=$1
expected=$2
short=${expected:0:12}
attempts=${WAIT_ATTEMPTS:-60}
interval=${WAIT_INTERVAL:-20}

report() { echo "deployed=$1" >> "${GITHUB_OUTPUT:-/dev/null}"; }

for ((i = 1; i <= attempts; i++)); do
  bid=$(curl -sf --max-time 20 "$base/status" | python3 -c 'import json,sys; print(json.load(sys.stdin)["data"]["buildId"])' 2>/dev/null || echo unreachable)
  echo "attempt $i: buildId=$bid (want $short)"
  if [[ $bid == "$short" ]]; then
    report true
    exit 0
  fi
  if [[ $bid =~ ^[0-9a-f]{12}$ ]] \
    && live=$(git rev-parse --verify --quiet "$bid^{commit}") \
    && git merge-base --is-ancestor "$live" "$expected" \
    && bash scripts/deploy-input-diff.sh "$live" "$expected"; then
    echo "::notice::no deploy input changed since live build $bid; nothing to wait for"
    report true
    exit 0
  fi
  sleep "$interval"
done
report false
echo "::warning::The production deploy did not report buildId $short in time — smokes run against the PREVIOUS deploy."
