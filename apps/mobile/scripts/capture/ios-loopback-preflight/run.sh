#!/usr/bin/env bash
set -euo pipefail

[[ $(uname -s) == Darwin && $(uname -m) == arm64 ]] || {
  echo 'This preflight requires the standard arm64 macos-26 Actions runner.' >&2
  exit 1
}
: "${RUNNER_TEMP:?Expected a disposable Actions runner}"
[[ ${GITHUB_ACTIONS:-} == true && ${GITHUB_EVENT_NAME:-} == workflow_dispatch ]]
[[ ! -d apps/mobile/app && ! -d apps/mobile/ios && ! -d backend/src ]]
for tool in xcrun xcodebuild codesign python3 lsof openssl; do command -v "$tool" >/dev/null; done
src=$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)
work=$(mktemp -d "$RUNNER_TEMP/p17-ios-loopback.XXXXXXXX")
server_pid=''
udid=''
cleanup() {
  local rc=$?
  trap - EXIT
  if [[ -n $udid ]]; then
    xcrun simctl shutdown "$udid" >/dev/null 2>&1 || true
    xcrun simctl delete "$udid" >/dev/null 2>&1 || rc=1
  fi
  if [[ -n $server_pid ]]; then
    kill "$server_pid" 2>/dev/null || true
    wait "$server_pid" 2>/dev/null || true
  fi
  rm -rf -- "$work"
  exit "$rc"
}
trap cleanup EXIT
trap 'exit 130' INT
trap 'exit 143' TERM

xcodebuild -version
sdk=$(xcrun --sdk iphonesimulator --show-sdk-path)
xcrun --sdk iphonesimulator --show-sdk-version
runtime=com.apple.CoreSimulator.SimRuntime.iOS-26-5
device=com.apple.CoreSimulator.SimDeviceType.iPhone-17e
bundle=ly.ulara.synthetic.loopbackpreflight
xcrun simctl list --json > "$work/inventory.json"
python3 - "$work/inventory.json" "$runtime" "$device" <<'PY'
import json, sys
with open(sys.argv[1]) as f:
    inv = json.load(f)
assert any(x.get('identifier') == sys.argv[2] and x.get('isAvailable') for x in inv['runtimes']), 'Required iOS 26.5 runtime is not available'
assert any(x.get('identifier') == sys.argv[3] for x in inv['devicetypes']), 'Required iPhone 17e simulator profile is not available'
assert not any(x.get('state') == 'Booted' for ds in inv['devices'].values() for x in ds), 'Expected no prebooted simulator'
PY

# Create a toolkit-only fixture, not a product binary or account identity.
token=$(openssl rand -hex 16)
python3 "$src/loopback-fixture.py" "$work" "$token" &
server_pid=$!
for ((i=0;i<40;i++)); do
  [[ -s $work/port ]] && break
  kill -0 "$server_pid"
  sleep 0.25
done
[[ -s $work/port ]]
read -r port < "$work/port"
[[ $port =~ ^[0-9]{4,5}$ && $port -gt 1023 && $port -le 65535 ]]
listener=$(lsof -Pan -iTCP:"$port" -sTCP:LISTEN -Fpn | grep -E '^[pn]')
[[ $listener == "p${server_pid}"$'\n'"n127.0.0.1:${port}" ]]

app="$work/P17Loopback.app"
mkdir "$app"
python3 - "$app/Info.plist" "$bundle" "$port" "$token" <<'PY'
import plistlib, sys
with open(sys.argv[1], 'wb') as f:
    plistlib.dump(dict(CFBundleIdentifier=sys.argv[2], CFBundleExecutable='P17Loopback',
                       CFBundleName='P17 Loopback', CFBundleDisplayName='P17 Loopback',
                       CFBundleInfoDictionaryVersion='6.0', CFBundlePackageType='APPL',
                       CFBundleVersion='1', CFBundleShortVersionString='1.0',
                       MinimumOSVersion='17.0', CFBundleSupportedPlatforms=['iPhoneSimulator'],
                       UIDeviceFamily=[1], UILaunchScreen={},
                       NSAppTransportSecurity={'NSExceptionDomains': {'127.0.0.1': {
                           'NSExceptionAllowsInsecureHTTPLoads': True}}},
                       PreflightPort=int(sys.argv[3]), PreflightToken=sys.argv[4]), f)
PY
xcrun --sdk iphonesimulator swiftc -parse-as-library -sdk "$sdk" \
  -target arm64-apple-ios17.0-simulator "$src/LoopbackPreflight.swift" -o "$app/P17Loopback"
codesign --force --sign - "$app"
codesign --verify --strict "$app"
xcrun vtool -show-build "$app/P17Loopback" | grep -Eq 'platform[[:space:]]+IOSSIMULATOR'

udid=$(xcrun simctl create P17Loopback "$device" "$runtime")
[[ $udid =~ ^[[:xdigit:]]{8}-[[:xdigit:]]{4}-[[:xdigit:]]{4}-[[:xdigit:]]{4}-[[:xdigit:]]{12}$ ]]
xcrun simctl boot "$udid"
xcrun simctl bootstatus "$udid" -b
xcrun simctl install "$udid" "$app"
xcrun simctl launch "$udid" "$bundle"
container=$(xcrun simctl get_app_container "$udid" "$bundle" data)
[[ -d $container ]]
for ((i=0;i<40;i++)); do
  [[ -s $container/Documents/loopback-proof.json && -s $work/host-saw-fixture-request ]] && break
  sleep 0.25
done
[[ -s $work/host-saw-fixture-request && -s $container/Documents/loopback-proof.json ]]
python3 - "$container/Documents/loopback-proof.json" "$token" <<'PY'
import json, sys
with open(sys.argv[1]) as f:
    assert json.load(f) == {'token': sys.argv[2], 'mode': 'synthetic-loopback-only'}
PY
xcrun simctl io "$udid" screenshot "$work/toolkit-screen.png"
python3 - "$work/toolkit-screen.png" <<'PY'
import struct, sys
with open(sys.argv[1], 'rb') as f:
    png = f.read(24)
assert png[:16] == b'\x89PNG\r\n\x1a\n\x00\x00\x00\rIHDR'
w, h = struct.unpack('>II', png[16:24])
assert h > w > 300
print(f'Synthetic screenshot created: {w}x{h}; no visual claim, not uploaded')
PY
printf 'P17 synthetic iOS preflight: iPhone 17e / iOS 26.5, compile, boot, install, launch and localhost challenge verified.\n'
