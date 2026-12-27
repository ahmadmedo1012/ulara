#!/usr/bin/env bash
# Preflight smoke test: does the on-device bracket run on this emulator image,
# before an APK is ever built? It runs on an idle screen, so it says nothing
# about the 3 s window while a video plays; only acceptance proves that.
# Fails closed. Fixed-vocabulary output only.
set -euo pipefail
here=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)
ADB="$ANDROID_HOME/platform-tools/adb"
out=$(mktemp -d)
fail() { echo "android-infra bracket-selftest=failed reason=$1"; exit 1; }
device() { timeout "$1" "$ADB" -s emulator-5554 "${@:2}"; }
bash "$here/build-bracket.sh" "$out/lecture-bracket.apk" > "$out/build.log" 2>&1 || fail compile
device 60 install -r -t "$out/lecture-bracket.apk" > "$out/install.log" 2>&1 || fail install
pulled() { device 20 exec-out run-as ly.ulara.proof cat "files/lecture-proof-probe$1"; }
# The helper removes its earlier files itself, before writing anything.
device 60 shell am instrument -w -e phase probe ly.ulara.proof/.Bracket > "$out/run.log" 2>&1 || fail instrument-exit
report=$(tr -d '\r' < "$out/run.log" | grep -v '^$' || true)
if [[ $report != $'INSTRUMENTATION_RESULT: bracket=ok\nINSTRUMENTATION_CODE: -1' ]]; then
  where=$(grep -oE 'bracket=failed-(start|connect|root|tap|before-xml|png|after-xml|times)' <<< "$report" | head -n1 || true)
  warm=$(pulled -warm.txt 2>/dev/null | grep -Ex '[01] [0-9]{1,6}' || echo unknown)
  echo "android-infra bracket-selftest root-ready-ms=${warm// /,}"
  fail "instrument-result ${where:-bracket=no-report}"
fi
# Numbers only: whether a root became readable, and after how many milliseconds.
pulled -warm.txt > "$out/warm.txt" || fail evidence-read
warm=$(grep -Ex '[01] [0-9]{1,6}' "$out/warm.txt" || echo unknown)
echo "android-infra bracket-selftest root-ready-ms=${warm// /,}"
for name in -before.xml .png -after.xml -times.txt; do
  pulled "$name" > "$out/probe$name" || fail evidence-read
done
# A dump with a null root exits without writing, so an old file must not count.
device 20 shell rm -f /sdcard/lecture-proof-control.xml || fail cleanup
device 40 shell uiautomator dump /sdcard/lecture-proof-control.xml > "$out/control.log" 2>&1 || fail control-dump
device 20 exec-out cat /sdcard/lecture-proof-control.xml > "$out/control.xml" || fail control-dump
timing=$(PYTHONDONTWRITEBYTECODE=1 python3 - "$out" "$here" <<'PY'
import re, struct, sys, types, zlib, xml.etree.ElementTree as E
out, here = sys.argv[1], sys.argv[2]
# On failure print only the name of the failing check and file sizes: fixed
# words and numbers, never device content.
step = 'start'
def read(name):
    global step
    data = open(f'{out}/probe{name}', 'rb').read()
    label = {'-before.xml': 'before-xml', '-after.xml': 'after-xml', '.png': 'png', '-times.txt': 'times'}[name]
    # exec-out returns 0 even when the device file does not exist.
    step = f'{label}-missing'
    assert not data.startswith(b'cat:')
    step = f'{label}-empty'
    assert data
    return data
try:
    for side in ('before', 'after'):
        data = read(f'-{side}.xml')
        step = f'{side}-xml-parse'
        root = E.fromstring(data)
        step = f'{side}-xml-no-nodes'
        assert root.tag == 'hierarchy' and root.find('node') is not None
    keys = ('index', 'text', 'resource-id', 'class', 'package', 'content-desc', 'clickable', 'enabled', 'bounds')
    def rows(root):
        # (position under each ancestor, fields): same nodes, same parents, same order.
        found = []
        def walk(node, path):
            values = tuple(node.get(key) for key in keys)
            assert node.tag == 'node' and None not in values
            found.append((path, values))
            for at, child in enumerate(node):
                walk(child, path + (at,))
        assert root.tag == 'hierarchy' and root.get('rotation') is not None
        for at, child in enumerate(root):
            walk(child, (at,))
        assert found
        return root.get('rotation'), found
    step = 'control-parse'
    control = E.parse(f'{out}/control.xml').getroot()
    step = 'control-incomplete'
    control = rows(control)
    for side in ('before', 'after'):
        step = f'{side}-xml-incomplete'
        mine = rows(E.parse(f'{out}/probe-{side}.xml').getroot())
        step = f'{side}-differs-from-platform-dump'
        assert mine == control
    data = read('.png')
    # The acceptance probe's own raster check (rows, filter bytes, IEND). Pillow
    # is not installed in preflight, so stub that import and add the CRC check.
    step = 'probe-import'
    sys.modules['PIL'] = types.SimpleNamespace(Image=None, ImageFile=None, __version__='unused')
    sys.path.insert(0, here)
    import probe
    step = 'png-raster'
    probe.check_adb_png_rows(data)
    step = 'png-crc'
    at = 8
    while at < len(data):
        size, kind = struct.unpack_from('>I4s', data, at)
        assert zlib.crc32(data[at + 4:at + 8 + size]) == struct.unpack_from('>I', data, at + 8 + size)[0]
        at += 12 + size
    assert at == len(data)
    text = read('-times.txt').decode('ascii', 'replace')
    step = 'times-format'
    match = re.fullmatch(r'(\d{1,6}) (\d{1,6}) (\d{1,6})\n', text)
    first, picture, last = map(int, match.groups())
    step = 'times-order'
    assert first <= picture <= last
except Exception:
    import os
    sizes = ','.join(str(os.path.getsize(f'{out}/probe{n}')) for n in ('-before.xml', '.png', '-after.xml', '-times.txt'))
    print(f'{step} bytes={sizes}')
    raise SystemExit(1)
print(f'{first},{picture},{last}')
PY
) || fail "evidence check=${timing:-unknown}"
echo "android-infra bracket-selftest=passed scope=idle-screen-smoke platform-dump=equal ms=$timing"
rm -rf "$out"
