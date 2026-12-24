#!/usr/bin/env bash
# Invoked by run-loopback-only.sh after namespace attestation with privileges dropped.
set -euo pipefail
mode=${1:-}
[[ $# -eq 1 && ${GITHUB_ACTIONS:-} == true && $(id -u) -gt 0 ]] || exit 1
case "$mode" in
  preflight) [[ -z ${SOURCE_SHA:-} ]] || exit 1 ;;
  acceptance) [[ ${SOURCE_SHA:-} =~ ^[a-f0-9]{40}$ ]] || exit 1 ;;
  *) exit 1 ;;
esac
PROOF=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)
private=$(mktemp -d "${RUNNER_TEMP}/lecture-runtime.XXXXXXXX")
PHASE='namespace attestation before emulator'
trap 'code=$?; if (( code != 0 )); then printf "::error::Isolated lecture runtime failed: %s (exit %s)\n" "$PHASE" "$code" >&2; fi' EXIT
# Re-attest here too, so invoking this helper directly cannot launch anything on a normal runner network.
namespace_receipt=$(python3 "$PROOF/loopback-receipt.py")
printf '%s\n' "$namespace_receipt"

ADB="$ANDROID_HOME/platform-tools/adb"
PHASE='isolated ADB and Pixel 5 boot'
"$ADB" start-server > "$private/adb.log" 2>&1
"$ANDROID_HOME/emulator/emulator" -port 5554 -avd lecture-runtime -no-window -gpu swiftshader_indirect \
  -noaudio -no-boot-anim -no-snapshot -memory 4096 -cores 2 -accel on > "$private/emulator.log" 2>&1 &
emulator=$!
booted=false
end=$((SECONDS + 720))
while (( SECONDS < end )); do
  kill -0 "$emulator"
  prop=$(timeout 5 "$ADB" -s emulator-5554 shell getprop sys.boot_completed 2>/dev/null || true)
  if [[ ${prop//$'\r'/} == 1 ]]; then booted=true; break; fi
  sleep 3
done
"$booted"
actual=$("$ADB" devices | awk 'NR>1 && NF {print $1, $2}')
[[ $actual == 'emulator-5554 device' ]]
api=$("$ADB" -s emulator-5554 shell getprop ro.build.version.sdk)
[[ ${api//$'\r'/} == 34 ]]

PHASE='credential-free owned guest transport'
marker=$(python3 -c 'import secrets; print(secrets.token_hex(16))')
python3 "$PROOF/guarded-transport.py" serve "$marker" "$private/canary.ready" > "$private/canary.log" 2>&1 &
canary=$!
for _ in {1..15}; do
  if [[ -f $private/canary.ready ]]; then break; fi
  kill -0 "$canary"
  sleep 1
done
test -f "$private/canary.ready"
python3 "$PROOF/guarded-transport.py" guest-canary "$marker"
kill "$canary"
wait "$canary" 2>/dev/null || true
if [[ $mode == preflight ]]; then
  printf '%s\n' 'PASS: credential-free API-34 guest reached both owned runner loopback canaries. No application was installed or launched.'
  exit 0
fi

PHASE='exact candidate and disposable PostgreSQL'
[[ $(git rev-parse HEAD) == "$SOURCE_SHA" && $DATABASE_URL == postgresql://ulara@localhost:5433/ulara ]]
[[ ! -e tools/pgdata && ! -e tools/pgsock && ! -e lecture-acceptance-evidence ]]
mkdir lecture-acceptance-evidence
printf '%s\n' "$namespace_receipt" > lecture-acceptance-evidence/network-namespace.json
bash tools/boot-pg.sh > "$private/postgres.log" 2>&1
node -e '
  const { Client } = require("./tools/node_modules/pg");
  (async () => {
    const c = new Client({ host: "127.0.0.1", port: 5433, user: "ulara", database: "postgres" });
    await c.connect();
    try { await c.query("CREATE DATABASE ulara"); } finally { await c.end(); }
  })().catch(() => process.exitCode = 1);
'
npm run db:deploy > "$private/migrate.log" 2>&1
npm run db:seed > "$private/seed.log" 2>&1

PHASE='local backend and pinned fixture readiness'
export JWT_ACCESS_SECRET JWT_REFRESH_SECRET ULARA_TEST_ACCOUNTS=1 PORT=4000
JWT_ACCESS_SECRET=$(openssl rand -hex 48)
JWT_REFRESH_SECRET=$(openssl rand -hex 48)
npm run dev -w backend > "$private/backend.log" 2>&1 &
server=$!
node "$PROOF/fixture.cjs" > lecture-acceptance-evidence/media.log 2>&1 &
media=$!
services=false
for _ in {1..40}; do
  kill -0 "$server" "$media"
  if [[ -s lecture-acceptance-evidence/fixture.json ]] &&
     curl --noproxy '*' --max-time 2 --fail --silent http://127.0.0.1:4000/api/v1/status >/dev/null &&
     curl --noproxy '*' --max-time 2 --fail --silent http://127.0.0.1:4001/status >/dev/null; then
    services=true; break
  fi
  sleep 3
done
"$services"
# Guest reaches real enabled loopback services and the backend reports local providers before install/login.
python3 "$PROOF/guarded-transport.py" guest-services | tee lecture-acceptance-evidence/network-prelogin.json

PHASE='focused lecture proof'
"$ADB" -s emulator-5554 shell input keyevent 82
for scale in window_animation_scale transition_animation_scale; do
  "$ADB" -s emulator-5554 shell settings put global "$scale" 0.0
done
# The existing onboarding journey needs Reanimated entering text to render.
"$ADB" -s emulator-5554 shell settings put global animator_duration_scale 1.0
python3 "$PROOF/probe.py"
