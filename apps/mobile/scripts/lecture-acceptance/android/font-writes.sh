#!/usr/bin/env bash
# Counts writes per boot-font cache file on a cold first launch of the release
# APK. Each file must be written exactly once: a second writer truncates a file
# that expo-font/hwui may already have mapped (SIGBUS).
# Needs a rooted emulator (google_apis image). No backend, no product data.
set -euo pipefail

APK="${1:?release apk}"
OUT="${2:?output dir}"
PKG=ly.ulara.app
CYCLES="${CYCLES:-10}"
CACHE=/data/data/$PKG/cache
mkdir -p "$OUT"

declare -A FONT=(
  [ba73b8c18f3ecabea995bfe7535607e1]=plex400
  [daa38886b4ccd0f6e51cf6d2f5c6fb92]=plex500
  [719a0ad23789571b3e5f40f95e50c791]=plex600
  [db14cbdd87f0e4ad48c703f5313038f3]=plex700
  [3656dcb247d3a6cd141f7601c2101125]=mono400
  [a298cd61aebdb709299e2a7deb73ed93]=mono500
)

inconclusive() {
  echo "::error::INCONCLUSIVE: $1"
  exit 1
}

WATCH_PID=
start_watch() { # dir file
  # -tt: a tty keeps inotifyd's output line buffered, so killing it loses nothing.
  adb shell -tt "inotifyd - $1:rncw" </dev/null >"$2" 2>&1 &
  WATCH_PID=$!
  sleep 2
}
stop_watch() {
  sleep 1
  adb shell pkill inotifyd || true
  wait "$WATCH_PID" 2>/dev/null || true
}
# close-after-write events for one file name
writes() { # events-file name
  tr -d '\r' <"$1" | awk -F'\t' -v n="$2" '$3 == n && index($1, "w") { c++ } END { print c + 0 }'
}

adb root >/dev/null
adb wait-for-device
adb install -r "$APK" >/dev/null

# Self-test: the watcher must see two separate writes of one file.
adb shell 'command -v inotifyd >/dev/null' || inconclusive "no inotifyd on this image"
adb shell 'rm -rf /data/local/tmp/fw && mkdir /data/local/tmp/fw'
start_watch /data/local/tmp/fw "$OUT/selftest.events"
adb shell 'echo a > /data/local/tmp/fw/probe'
sleep 1
adb shell 'echo b > /data/local/tmp/fw/probe'
stop_watch
[ "$(writes "$OUT/selftest.events" probe)" = 2 ] || inconclusive "watcher self-test did not count 2 writes"

bad=0
: >"$OUT/summary.txt"
for cycle in $(seq 1 "$CYCLES"); do
  adb shell am force-stop $PKG
  adb shell pm clear $PKG >/dev/null
  # The watched directory has to exist before launch; create it as the app's own.
  adb shell "d=/data/data/$PKG; u=\$(stat -c %u \$d); mkdir -p $CACHE && chown \$u:\$u $CACHE && chmod 2771 $CACHE && chcon \$(ls -dZ \$d | cut -d' ' -f1) $CACHE"
  adb shell "ls $CACHE/ExponentAsset-* 2>/dev/null" | grep -q . && inconclusive "cache not empty before launch"
  adb logcat -b all -c || true
  events="$OUT/cycle-$cycle.events"
  start_watch $CACHE "$events"
  adb shell am start -W -n $PKG/$PKG.MainActivity >/dev/null
  sleep 20
  stop_watch
  adb logcat -b all -d >"$OUT/cycle-$cycle.logcat"
  signals=$(grep -cE "Fatal signal .*\($PKG\)" "$OUT/cycle-$cycle.logcat" || true)
  line="cycle=$cycle"
  for hash in "${!FONT[@]}"; do
    n=$(writes "$events" "ExponentAsset-$hash.ttf")
    line="$line ${FONT[$hash]}=$n"
    [ "$n" = 0 ] && inconclusive "cycle $cycle: ${FONT[$hash]} never written, so the launch did not exercise the font path"
    [ "$n" = 1 ] || bad=1
  done
  line="$line fatal_signals=$signals"
  [ "$signals" = 0 ] || bad=1
  echo "$line" | tee -a "$OUT/summary.txt"
  echo "::notice title=font-writes::$line"
done
adb exec-out screencap -p >"$OUT/last-launch.png" || true

if [ "$bad" != 0 ]; then
  echo "::error::a font file was written more than once, or the app took a fatal signal"
  exit 1
fi
echo "::notice title=font-writes::PASS $CYCLES cold launches, every font file written once"
