#!/usr/bin/env bash
# tiny anonymous-or-token CI status check (token from /tmp/.gh-token if present)
SHA="${1:-}"
AUTH=""
[ -f /tmp/.gh-token ] && AUTH="Authorization: Bearer $(cat /tmp/.gh-token)"
SHA="${SHA:-$(git -C /home/z/ulara rev-parse HEAD)}"
curl -s --max-time 20 -H "$AUTH" "https://api.github.com/repos/ahmadmedo1012/ulara/actions/runs?head_sha=$SHA" | python3 -c "
import json, sys
try:
    d = json.load(sys.stdin)
    runs = d.get('workflow_runs', [])
    if not runs: print('NO RUNS for', '$SHA'[:8], d.get('message', '')[:50]); sys.exit(0)
    for r in runs:
        print(f\"{r['id']}  {r['name'][:28]:28} {r['status']:12} {r['conclusion']}\"  )
except Exception as e:
    print('ERR', e)"
