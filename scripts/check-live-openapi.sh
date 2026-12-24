#!/usr/bin/env bash
# Compare the exact live release contract. No credentials or redirects.
set -euo pipefail
if [[ $# != 2 || $1 != */api/v1 || ! $2 =~ ^[0-9a-f]{40}$ ]]; then
  echo 'usage: check-live-openapi.sh API_BASE EXPECTED_COMMIT' >&2
  exit 2
fi
base=$1
expected=$2
if [[ $(git rev-parse HEAD) != "$expected" ]]; then
  echo 'FAIL: checked-out contract does not belong to the expected commit' >&2
  exit 1
fi
files=$(mktemp -d)
trap 'rm -rf "$files"' EXIT

fetch_json() {
  local url=$1 body=$2 meta code media rc=0
  meta=$(curl --silent --show-error --compressed --max-time 30 --output "$body" \
    --write-out '%{http_code}\t%{content_type}' "$url") || rc=$?
  IFS=$'\t' read -r code media <<< "$meta"
  printf 'GET %s status=%s type=%q curl_exit=%s\n' "$url" "${code:-000}" "${media:-missing}" "$rc" >&2
  media=${media%%;*}
  if [[ $rc != 0 || $code != 200 || ( ${media,,} != application/json && ${media,,} != application/vnd.oai.openapi+json ) ]]; then
    echo "FAIL: expected HTTP 200 JSON from $url" >&2
    return 1
  fi
}

live_build_id() {
  fetch_json "$base/status" "$files/status.json" || return 1
  fetch_json "$base/health" "$files/health.json" || return 1
  python3 - "$files/status.json" "$files/health.json" <<'PY'
import json
import re
import sys
from pathlib import Path

try:
    data = [json.loads(Path(file).read_bytes())["data"] for file in sys.argv[1:]]
    ids = [item["buildId"] for item in data]
    if not all(item.get("ok") is True for item in data):
        raise ValueError("status or health is not healthy")
    if ids[0] != ids[1] or not isinstance(ids[0], str) or not re.fullmatch(r"[0-9a-f]{12}", ids[0]):
        raise ValueError("status and health do not identify the same build")
except (OSError, ValueError, TypeError, KeyError, AttributeError) as exc:
    sys.exit(f"FAIL: cannot verify live deployment revision: {exc}")
print(ids[0])
PY
}

short=$(live_build_id)
if ! live=$(git rev-parse --verify "$short^{commit}") || [[ $live != "$short"* ]]; then
  echo "FAIL: cannot resolve live build ID $short to an unambiguous commit" >&2
  exit 1
fi
if [[ $live != "$expected" ]]; then
  if ! git merge-base --is-ancestor "$live" "$expected"; then
    echo "FAIL: live commit $live is not an ancestor of expected $expected" >&2
    exit 1
  fi
  if ! bash scripts/deploy-input-diff.sh "$live" "$expected"; then
    echo "FAIL: live commit $live differs from expected shipping commit $expected or the deploy diff could not be verified" >&2
    exit 1
  fi
  echo "No deploy inputs changed: comparing live commit $live; checked-out reference is $expected."
else
  echo "Verified expected live commit $live."
fi

asset="${base%/api/v1}/assets/openapi-$live.json"
fetch_json "$asset" "$files/live.json"
if [[ $(live_build_id) != "$short" ]]; then
  echo 'FAIL: the verified live revision changed or became unavailable during OpenAPI retrieval' >&2
  exit 1
fi
python3 scripts/compare-live-openapi.py --expect-revision "$live" docs/api/openapi.json "$files/live.json"
