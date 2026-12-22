#!/usr/bin/env bash
# ═══════════════════════════════════════════════════════════════════════════
# ci-visual-r373.sh — the r373 CI VISUAL smoke (the r372 manual campaign,
# automated). Rides the prebuilt dev-client lane's emulator.
#
# The two-layer CountUp guard (the core idea — r372 item 07):
#   layer 1: uiautomator dump — find every node whose TEXT is bare digits
#            (the KPI cells' accessibility label carries the number even
#            when the render is blank — that's exactly why a Maestro text
#            assert canNOT guard the blank-CountUp class);
#   layer 2: crop each such node's BOUNDS from a screencap and require
#            real ink pixels (dark-on-light or light-on-dark). A blank
#            cell fails; a rendered count passes.
#
# Plus: the dark flip, the Arabic-Indic numerals flip, and the offline
# snackbar → reconnect machine.
#
# Requires: maestro + adb on PATH, a booted emulator, the app installed
# and the backend reachable at 10.0.2.2:4000, python3 with Pillow.
# ═══════════════════════════════════════════════════════════════════════════
set -uo pipefail
# r441: REPO now derives from git like fast-lane.sh. The old
# `$(dirname "$0")/../..` assumed the script lived at <repo>/scripts/ —
# it has lived at <repo>/apps/mobile/scripts/ since 54fb9939, so the
# derivation resolved to <repo>/apps and every flow path doubled
# ("apps/apps/mobile/…", Flow path does not exist — the r373 visual
# legs have failed on this since d77788b9, behind the journey reds).
HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO="$(git -C "$HERE" rev-parse --show-toplevel)" || exit 1
MAESTRO="${MAESTRO:-$HOME/.maestro/bin/maestro}"
WORK="$(mktemp -d)"
FAIL=0
step() { printf '\n── r373 visual smoke: %s\n' "$*"; }
die()  { printf '✘ %s\n' "$*" >&2; FAIL=1; }

python3 -c 'import PIL' 2>/dev/null || python3 -m pip install --quiet pillow || die "Pillow unavailable — the pixel guard cannot run"

dump_ui() { adb exec-out uiautomator dump /dev/tty 2>/dev/null; }

# The pixel guard: every bare-digit node's bounds must contain ink.
guard_digit_nodes() {
  dump_ui > "$WORK/ui.xml"
  python3 - "$WORK/ui.xml" "$WORK/shot.png" <<'PY'
import sys, re, subprocess, io
from xml.etree import ElementTree as ET
from PIL import Image

ui_path, shot_path = sys.argv[1], sys.argv[2]
xml = open(ui_path, encoding='utf-8', errors='replace').read()
# r441: uiautomator's /dev/tty dump can append junk after the document
# (a second fragment / prompt noise — "junk after document element"
# killed this guard on both Dec-16 and Dec-17 runs). Parse ONLY the
# first complete <hierarchy> document; a truly absent tree still
# raises, which is the honest infra failure it should be.
m = re.search(r'<hierarchy.*</hierarchy>', xml, re.S)
root = ET.fromstring(m.group(0)) if m else ET.fromstring(xml[xml.index('<'):]) if '<' in xml else ET.fromstring(xml)

nodes = []
def walk(n):
    txt = (n.get('text') or '').strip()
    b = n.get('bounds') or ''
    if re.fullmatch(r'\d{1,6}', txt) and b:
        nodes.append((txt, b))
    for c in n.findall('node'):
        walk(c)
walk(root)

if not nodes:
    print('GUARD-FAIL: no bare-digit nodes in the tree — the KPI layer did not mount')
    sys.exit(1)

subprocess.run(['adb','exec-out','screencap','-p'], stdout=open(shot_path,'wb'), check=True)
img = Image.open(shot_path).convert('L')
W, H = img.size
checked = 0
results = []
for txt, b in nodes:
    m = re.match(r'\[(\d+),(\d+)\]\[(\d+),(\d+)\]', b)
    if not m: continue
    x1, y1, x2, y2 = map(int, m.groups())
    x2, y2 = min(x2, W), min(y2, H)
    if x2 - x1 < 8 or y2 - y1 < 8: continue
    crop = img.crop((x1, y1, x2, y2))
    px = list(crop.getdata())
    # ink = pixels far from the band's own median (text glyphs on paper,
    # in EITHER theme — the median adapts to dark mode too)
    px_sorted = sorted(px); med = px_sorted[len(px)//2]
    ink = sum(1 for v in px if abs(v - med) > 60)
    ratio = ink / len(px)
    results.append((txt, ratio))
    checked += 1
    if ratio < 0.02:
        print(f'GUARD-FAIL: digit node "{txt}" at {b} is BLANK (ink ratio {ratio:.4f}) — the CountUp-blank class')
        sys.exit(1)
print(f'GUARD-PASS: {checked} digit node(s) rendered real ink: ' +
      ', '.join(f'{t}({r:.2f})' for t, r in results))
PY
}

# ── [1] boot → login → the student dashboard ───────────────────────────────
step '[1] student boot → login → dashboard'
"$MAESTRO" test "$REPO/apps/mobile/.maestro/ci-visual-r373.yaml" \
  -e EMAIL=student@test.ly -e PASSWORD=12345678 2>&1 | tail -3
[ "${PIPESTATUS[0]}" = "0" ] || die 'student boot/login journey failed'
sleep 4
guard_digit_nodes || die 'the digit-ink guard failed on the student dashboard'

# ── [2] dark flip via the app's own settings ───────────────────────────────
step '[2] المظهر → داكن'
"$MAESTRO" test "$REPO/apps/mobile/.maestro/shots-dark.yaml" \
  -e EMAIL=student@test.ly -e PASSWORD=12345678 2>&1 | tail -2
[ "${PIPESTATUS[0]}" = "0" ] || die 'the dark flip journey failed'
sleep 2
dump_ui | grep -q 'الإعدادات' || true
adb shell am start -W -a android.intent.action.VIEW -d 'ulara://student/dashboard' ly.ulara.app >/dev/null
sleep 5
adb exec-out screencap -p > "$WORK/dark-dash.png"
python3 - "$WORK/dark-dash.png" <<'PY' || exit 1
import sys
from PIL import Image
img = Image.open(sys.argv[1]).convert('L')
px = list(img.crop((0, 300, img.size[0], 600)).getdata())
med = sorted(px)[len(px)//2]
dark_bg = med < 90
print('DARK-PASS: the top band median luminance is', med, '(dark palette)' if dark_bg else '⚠ still light — preference did not apply')
sys.exit(0 if dark_bg else 1)
PY

# ── [3] numerals → Arabic-Indic ────────────────────────────────────────────
step '[3] الأرقام → ٠١٢٣ عربية-هندية'
"$MAESTRO" test "$REPO/apps/mobile/.maestro/check-numerals.yaml" \
  -e EMAIL=student@test.ly -e PASSWORD=12345678 2>&1 | tail -2
[ "${PIPESTATUS[0]}" = "0" ] || die 'the numerals journey failed'
adb shell am start -W -a android.intent.action.VIEW -d 'ulara://student/dashboard' ly.ulara.app >/dev/null
sleep 5
dump_ui > "$WORK/ui-ar.xml"
python3 - "$WORK/ui-ar.xml" <<'PY' || exit 1
import sys, re
from xml.etree import ElementTree as ET
xml = open(sys.argv[1], encoding='utf-8', errors='replace').read()
# r441: the same "junk after document element" cure the digit-ink guard
# got in ddb8a5ed — uiautomator's /dev/tty dump appends junk after the
# root element, and this guard died on it exactly the same way (run
# 50062098082 stage [3]: the flow itself COMPLETED — tap + screenshot —
# then the parse killed the stage). Parse ONLY the first complete
# <hierarchy> document; a truly absent tree still raises (honest).
m = re.search(r'<hierarchy.*</hierarchy>', xml, re.S)
root = ET.fromstring(m.group(0)) if m else ET.fromstring(xml[xml.index('<'):]) if '<' in xml else ET.fromstring(xml)
found = []
def walk(n):
    t = (n.get('text') or '')
    if re.search(r'[٠-٩]', t): found.append(t.strip()[:20])
    for c in n.findall('node'): walk(c)
walk(root)
print('NUMERALS-PASS: Arabic-Indic digits visible:', found[:4]) if found \
    else (print('NUMERALS-FAIL: no Arabic-Indic digit anywhere on the dashboard'), sys.exit(1))
PY

# ── [4] offline: cached dashboard + the honest snackbar on a cold route ────
step '[4] offline (airplane on) → snackbar → reconnect'
adb shell cmd connectivity airplane-mode enable; sleep 6
adb shell am start -W -a android.intent.action.VIEW -d 'ulara://student/research' ly.ulara.app >/dev/null
sleep 6
dump_ui > "$WORK/ui-off.xml"
grep -q 'لا يوجد اتصال بالشبكة' "$WORK/ui-off.xml" \
  || die 'the offline snackbar («لا يوجد اتصال بالشبكة») did not appear while the radio was off'
echo 'OFFLINE-PASS: the offline snackbar is up'
adb shell cmd connectivity airplane-mode disable; sleep 6
adb shell am start -W -a android.intent.action.VIEW -d 'ulara://student/dashboard' ly.ulara.app >/dev/null
sleep 5
guard_digit_nodes || die 'the digit-ink guard failed after reconnect'

# Branch-only P9 emulator characterization. Preserve all existing smoke assertions.
if [ "$FAIL" -eq 0 ]; then
  step '[5] P9 native lecture accessibility hierarchy'
  if ! command -v ffmpeg >/dev/null 2>&1; then
    timeout 120 sudo apt-get update && timeout 120 sudo apt-get install -y --no-install-recommends ffmpeg \
      || die 'ffmpeg unavailable for the runtime-only fixture'
  fi
  if [ "$FAIL" -eq 0 ]; then
    python3 "$REPO/apps/mobile/scripts/p9-lecture-emulator-probe.py" \
      || die 'P9 lecture characterization failed; inspect p9-lecture-native under forensics'
  fi
fi

printf '\nr373 visual smoke: %s\n' "$([ $FAIL = 0 ] && echo ALL-PASS || echo FAILED)"
exit $FAIL
