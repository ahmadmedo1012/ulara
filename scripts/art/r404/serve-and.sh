#!/usr/bin/env bash
# r404 serve-and — run a command against a private Vite dev server.
# Background jobs die when a tool call returns, so the server and the
# command MUST share one shell invocation: this wrapper starts Vite on
# a strict port, waits for readiness, runs "$@" from the repo root,
# then kills Vite.
#
#   scripts/art/r404/serve-and.sh 5173 -- npx tsx scripts/art/r404/shoot.mjs --out ../../art/r404/before
#
set -u
PORT="${1:?usage: serve-and.sh PORT -- COMMAND [ARGS...]}"
shift
if [ "${1:-}" = "--" ]; then shift; fi
ROOT="$(cd "$(dirname "$0")/../../.." && pwd)"

( cd "$ROOT/frontend" && "$ROOT/node_modules/.bin/vite" ${R404_PREVIEW:+preview} --port "$PORT" --strictPort ) >/tmp/r404-vite-$PORT.log 2>&1 &
VITE_PID=$!
for i in $(seq 1 120); do
  if curl -sf "http://localhost:$PORT" >/dev/null 2>&1; then break; fi
  if ! kill -0 "$VITE_PID" 2>/dev/null; then echo "vite died — see /tmp/r404-vite-$PORT.log"; exit 1; fi
  sleep 0.5
done

( cd "$ROOT" && "$@" )
RC=$?
kill "$VITE_PID" 2>/dev/null
exit $RC
