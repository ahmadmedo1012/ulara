#!/usr/bin/env bash
# Preflight smoke test: does the on-device bracket run on this emulator image,
# before an APK is ever built? It runs on an idle screen, so it says nothing
# about the 3 s window while a video plays; only acceptance proves that.
# Fails closed. Fixed-vocabulary output only.
set -euo pipefail
here=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)
ADB="$ANDROID_HOME/platform-tools/adb"
out=$(mktemp -d)
remote=/data/local/tmp/lecture-proof-probe
fail() { echo "android-infra bracket-selftest=failed reason=$1"; exit 1; }
device() { timeout "$1" "$ADB" -s emulator-5554 "${@:2}"; }
bash "$here/build-bracket.sh" "$out/lecture-bracket.jar" > "$out/build.log" 2>&1 || fail compile
device 30 push "$out/lecture-bracket.jar" /data/local/tmp/lecture-bracket.jar > "$out/push.log" 2>&1 || fail push
# Nothing from an earlier run may count.
device 20 shell rm -f "$remote-before.xml" "$remote.png" "$remote-after.xml" "$remote-times.txt" || fail cleanup
device 60 shell uiautomator runtest /data/local/tmp/lecture-bracket.jar \
  -s -c LectureBracket -e phase probe > "$out/run.log" 2>&1 || fail runtest-exit
[[ $(grep -cE $'^OK \\(1 test\\)\r?$' "$out/run.log") == 1 ]] || fail runtest-result
if grep -qE 'FAILURES|INSTRUMENTATION_STATUS: Error|Process crashed' "$out/run.log"; then fail runtest-result; fi
for name in -before.xml .png -after.xml -times.txt; do
  device 20 exec-out cat "$remote$name" > "$out/probe$name" || fail evidence-read
done
timing=$(PYTHONDONTWRITEBYTECODE=1 python3 - "$out" "$here" <<'PY'
import re, struct, sys, types, zlib, xml.etree.ElementTree as E
out, here = sys.argv[1], sys.argv[2]
try:
    for side in ('before', 'after'):
        root = E.parse(f'{out}/probe-{side}.xml').getroot()
        assert root.tag == 'hierarchy' and root.find('node') is not None
    data = open(f'{out}/probe.png', 'rb').read()
    # The acceptance probe's own raster check (rows, filter bytes, IEND). Pillow
    # is not installed in preflight, so stub that import and add the CRC check.
    sys.modules['PIL'] = types.SimpleNamespace(Image=None, ImageFile=None, __version__='unused')
    sys.path.insert(0, here)
    import probe
    probe.check_adb_png_rows(data)
    at = 8
    while at < len(data):
        size, kind = struct.unpack_from('>I4s', data, at)
        assert zlib.crc32(data[at + 4:at + 8 + size]) == struct.unpack_from('>I', data, at + 8 + size)[0]
        at += 12 + size
    assert at == len(data)
    text = open(f'{out}/probe-times.txt', 'rb').read().decode('ascii')
    match = re.fullmatch(r'(\d{1,6}) (\d{1,6}) (\d{1,6})\n', text)
    first, picture, last = map(int, match.groups())
    assert first <= picture <= last
except Exception:
    raise SystemExit(1)
print(f'{first},{picture},{last}')
PY
) || fail evidence
echo "android-infra bracket-selftest=passed scope=idle-screen-smoke ms=$timing"
rm -rf "$out"
