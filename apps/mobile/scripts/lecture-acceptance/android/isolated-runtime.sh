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
# Emit only fixed vocabulary and numeric exits, never raw tool logs or serials.
boot_receipt() {
  printf 'android-infra stage=%s result=%s exit=%s hint=%s\n' "$1" "$2" "$3" "$4"
}
boot_hint() {
  local log=$1 sample="$private/diagnostic-sample.txt"
  if [[ ! -s $log ]]; then printf '%s' no-output; return; fi
  if ! tail -c 16384 "$log" > "$sample"; then printf '%s' unavailable; return; fi
  if LC_ALL=C grep -aiEq 'cannot start server on remote host' "$sample"; then printf '%s' socket-treated-as-remote
  elif LC_ALL=C grep -aiEq 'address already in use|cannot bind.*listener' "$sample"; then printf '%s' listener-bind-failure
  elif LC_ALL=C grep -aiEq 'connection refused|cannot connect to daemon' "$sample"; then printf '%s' daemon-not-reachable
  elif LC_ALL=C grep -aiEq '(/dev/kvm|KVM).*(denied|not found|not usable|not installed)|hardware acceleration.*(not|failed)' "$sample"; then printf '%s' acceleration-unavailable
  elif LC_ALL=C grep -aiEq 'unknown AVD|cannot find.*AVD|broken AVD system path|missing.*system image' "$sample"; then printf '%s' avd-or-image-unavailable
  elif LC_ALL=C grep -aiEq 'invalid command.line parameter|unknown (option|argument)' "$sample"; then printf '%s' unsupported-launch-option
  elif LC_ALL=C grep -aiEq 'device offline|device .*not found|no devices/emulators found' "$sample"; then printf '%s' device-not-ready
  elif LC_ALL=C grep -aiEq 'permission denied|operation not permitted' "$sample"; then printf '%s' permission-failure
  else printf '%s' unclassified-output
  fi
}
fail_boot_command() {
  local stage=$1 code=$2 log=$3 hint
  if [[ $code == 124 ]]; then hint=timeout; else hint=$(boot_hint "$log"); fi
  boot_receipt "$stage" failed "$code" "$hint"
  exit "$code"
}
read_adb_inventory() {
  # No raw device ID is emitted, even if there is an unexpected target.
  awk 'NR==1 {sub(/\r$/, ""); header=($0=="List of devices attached"); next}
       NF {n++; if ($1=="emulator-5554" && $2=="device") owned++}
       END {if (!header) print "unrecognized"; else if (!n) print "empty";
            else if (n==1 && owned==1) print "owned"; else print "unexpected-target"}' "$1"
}
require_emulator_liveness() {
  if kill -0 "$emulator" 2>/dev/null; then return; fi
  local code=0
  wait "$emulator" || code=$?
  boot_receipt emulator-liveness exited "$code" "$(boot_hint "$private/emulator.log")"
  exit "$((code == 0 ? 1 : code))"
}

printf '%s\n' 'android-infra guest-canaries=pending'
PHASE='isolated Platform-Tools provenance'
if /usr/bin/timeout 10 "$ADB" version > "$private/adb-version.log" 2>&1; then
  if revision=$(LC_ALL=C grep -Exm1 'Version [0-9]{1,3}\.[0-9]{1,3}\.[0-9]{1,3}-[0-9]{1,16}' "$private/adb-version.log") &&
     digest=$(/usr/bin/timeout 10 /usr/bin/sha256sum 2> "$private/adb-hash.log" < "$ADB") &&
     [[ ${digest%% *} =~ ^[0-9a-f]{64}$ ]]; then
    printf 'android-infra platform-tools=%s adb-sha256=%s\n' "${revision#Version }" "${digest%% *}"
  else
    boot_receipt adb-provenance failed 1 version-or-digest-unavailable
    exit 1
  fi
else
  fail_boot_command adb-provenance "$?" "$private/adb-version.log"
fi
PHASE='isolated ADB server start'
if /usr/bin/timeout 30 "$ADB" start-server > "$private/adb-start.log" 2>&1; then
  boot_receipt adb-server-start passed 0 command-completed
else
  fail_boot_command adb-server-start "$?" "$private/adb-start.log"
fi
PHASE='isolated ADB server readiness'
if /usr/bin/timeout 10 "$ADB" devices > "$private/adb-list.txt" 2> "$private/adb-list.log"; then
  mark=$(read_adb_inventory "$private/adb-list.txt")
  boot_receipt adb-server-readiness observed 0 "$mark"
  [[ $mark == empty ]]
else
  fail_boot_command adb-server-readiness "$?" "$private/adb-list.log"
fi

PHASE='isolated ADB socket bind verification'
if ! python3 "$PROOF/loopback-receipt.py" --adb-listener; then
  boot_receipt adb-listener failed 1 expected-loopback-bind-not-proven
  exit 1
fi

PHASE='isolated Pixel 5 emulator launch and liveness'
end=$((SECONDS + 720))
"$ANDROID_HOME/emulator/emulator" -port 5554 -avd lecture-runtime -no-window -gpu swiftshader_indirect \
  -noaudio -no-boot-anim -no-snapshot -memory 4096 -cores 2 -accel on > "$private/emulator.log" 2>&1 &
emulator=$!
sleep 1
require_emulator_liveness
boot_receipt emulator-liveness observed 0 process-alive

PHASE='isolated Android boot readiness'
booted=false
last_exit=0
last_state=no-probe
while (( SECONDS < end )); do
  require_emulator_liveness
  remaining=$((end - SECONDS))
  (( remaining > 0 )) || break
  if /usr/bin/timeout "$((remaining < 5 ? remaining : 5))" "$ADB" -s emulator-5554 shell getprop sys.boot_completed > "$private/adb-boot.txt" 2> "$private/adb-boot.log"; then
    last_exit=0
    prop=$(<"$private/adb-boot.txt")
    if [[ ${prop//$'\r'/} == 1 ]]; then booted=true; break; fi
    last_state=boot-property-not-ready
  else
    last_exit=$?
    last_state=$(boot_hint "$private/adb-boot.log")
    if [[ $last_exit == 124 ]]; then last_state=timeout; fi
  fi
  remaining=$((end - SECONDS))
  if (( remaining > 0 )); then sleep "$((remaining < 3 ? remaining : 3))"; fi
done
if ! "$booted"; then
  boot_receipt emulator-boot-readiness deadline "$last_exit" "$last_state"
  boot_receipt emulator-log observed 0 "$(boot_hint "$private/emulator.log")"
  exit 1
fi
boot_receipt emulator-boot-readiness passed 0 boot-property-set

PHASE='isolated Android target and API verification'
if /usr/bin/timeout 10 "$ADB" devices > "$private/adb-target.txt" 2> "$private/adb-target.log"; then
  mark=$(read_adb_inventory "$private/adb-target.txt")
  boot_receipt android-owned-target observed 0 "$mark"
  [[ $mark == owned ]]
else
  fail_boot_command android-owned-target "$?" "$private/adb-target.log"
fi
if /usr/bin/timeout 10 "$ADB" -s emulator-5554 shell getprop ro.build.version.sdk > "$private/adb-api.txt" 2> "$private/adb-api.log"; then
  api=$(<"$private/adb-api.txt")
  if [[ ${api//$'\r'/} != 34 ]]; then
    boot_receipt android-api failed 1 unexpected-api
    exit 1
  fi
  boot_receipt android-api passed 0 api-34
else
  fail_boot_command android-api "$?" "$private/adb-api.log"
fi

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
if ! python3 "$PROOF/guarded-transport.py" guest-canary "$marker"; then
  # Only whole lines of the fixed vocabulary leave the private log.
  LC_ALL=C grep -Ex 'android-infra host-canary port=(4000|4001) request=(expected|unexpected)-path' "$private/canary.log" ||
    printf '%s\n' 'android-infra host-canary request=none-recorded'
  exit 1
fi
printf '%s\n' 'android-infra guest-canaries=passed'
kill "$canary"
wait "$canary" 2>/dev/null || true
if [[ $mode == preflight ]]; then
  PHASE='on-device bracket self-test'
  bash "$PROOF/device-bracket.sh"
  printf '%s\n' 'PASS: credential-free API-34 guest reached both owned runner loopback canaries. No ULARA or product APK was installed or launched; a private debuggable bracket helper APK was installed and run.'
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
# npm run db:deploy wraps Prisma in a hosted-database preflight that resolves the
# host over DNS; this namespace has no resolver. Apply the same migrations with
# Prisma directly, to the disposable database asserted above.
(cd backend && DIRECT_DATABASE_URL="$DATABASE_URL" ../node_modules/.bin/prisma migrate deploy) > "$private/migrate.log" 2>&1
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
# probe.py and Maestro call a bare adb; use the attested SDK copy.
export PATH="$ANDROID_HOME/platform-tools:$PATH"
case "${LECTURE_JOURNEY:-lecture}" in
  lecture)
    bash "$PROOF/build-bracket.sh" "$private/lecture-bracket.apk" > "$private/bracket-build.log" 2>&1
    LECTURE_BRACKET_APK="$private/lecture-bracket.apk" python3 "$PROOF/probe.py" ;;
  teacher|teacher-exam)
    PHASE='teacher journey proof'
    PYTHONDONTWRITEBYTECODE=1 python3 "$PROOF/teacher.py" ;;
  *) exit 1 ;;
esac
