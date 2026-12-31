#!/usr/bin/env bash
# ═══════════════════════════════════════════════════════════════════════════
# r366 capture rig (iOS) — capture-ios.sh
#
# Boots the available iPhone SE-class / Pro Max-class / iPad simulators,
# installs the Release simulator build, and captures:
#   · the PUBLIC route sweep via ulara:// deep links (logged out)
#   · a dark pass + an accessibility large-text pass (iPhone SE-class)
#   · ONE student login journey (Maestro, checked against the leg's own
#     backend; a failure fails the leg) + the student sweep
# Screenshots land in shots/ios/<device>/. Status bar is dressed
# (9:41, full battery) for clean sheets.
# ═══════════════════════════════════════════════════════════════════════════
set -u
APP="$(ls build/DerivedData/Build/Products/Release-iphonesimulator/*.app 2>/dev/null | head -1)"
[ -n "${APP:-}" ] || { echo "::error::no simulator .app under build/DerivedData"; exit 1; }
MAESTRO="$HOME/.maestro/bin/maestro"
CAP="scripts/capture"
FAILS=""
mkdir -p shots/ios

pick() {
  for d in "$@"; do
    if xcrun simctl list devices available | grep -F "$d (" >/dev/null 2>&1; then echo "$d"; return; fi
  done
}
# r367: the macos-26 runner image retired the 15/16-era sims the r366 rig
# listed first — run 45814989647's iOS leg matched NOTHING (0 pngs, the
# `pick` fallthrough booted no device and every screenshot silently
# no-opped). The SE-class/Pro Max-class/iPad candidates now span the
# 2026 image's device catalogue (iPhone 16e/17 family, iPad Pro M4/M5);
# the 15/16-era names stay first so older images keep their exact pick.
PHONE_SM="$(pick "iPhone SE (3rd generation)" "iPhone 13 mini" "iPhone 16e" "iPhone 17 Pro" "iPhone 16 Pro" "iPhone 15")"
PHONE_LG="$(pick "iPhone 17 Pro Max" "iPhone 16 Pro Max" "iPhone 15 Pro Max" "iPhone 16 Pro")"
PAD="$(pick "iPad Pro 13-inch (M4)" "iPad Pro 13-inch (M5)" "iPad Pro 12.9-inch (6th generation)" "iPad Pro (12.9-inch) (6th generation)" "iPad Pro 11-inch (M4)" "iPad (10th generation)")"
echo "sims: sm=$PHONE_SM lg=$PHONE_LG pad=$PAD"
# the honest guard: an empty pick must FAIL the leg (a capture rig that
# captures nothing is a red rig, not a green one — run 45814989647's lesson)
if [ -z "${PHONE_SM:-}" ] || [ -z "${PHONE_LG:-}" ] || [ -z "${PAD:-}" ]; then
  echo "::error::no matching simulator names — dump the catalogue:"
  xcrun simctl list devices available
  exit 1
fi

sweep() { # sweep <DEVICE_NAME> <ROLE> <TAG>
  local DEV="$1" ROLE="$2" TAG="$3"
  local DIR="shots/ios/$DEV/$TAG"
  mkdir -p "$DIR"
  while IFS='|' read -r NAME ROUTE; do
    [ -z "${NAME:-}" ] && continue
    case "$NAME" in \#*) continue ;; esac
    xcrun simctl openurl booted "ulara://$ROUTE" >/dev/null 2>&1 || true
    sleep "${IOS_WAIT:-5}"
    xcrun simctl io booted screenshot "$DIR/$NAME.png" >/dev/null 2>&1 || true
    echo "captured ios/$DEV/$TAG/$NAME"
  done < "$CAP/routes-${ROLE}.txt"
}

dress() { xcrun simctl status_bar booted override --time "9:41" --batteryLevel 100 >/dev/null 2>&1 || true; }

run_device() { # run_device <NAME> <TAG_SUFFIX> <DO_STUDENT>
  local NAME="$1" SFX="$2" DO_STUDENT="$3"
  echo "── iOS: $NAME"
  # resolve the UDID (device names are ambiguous across iOS runtimes)
  local UDID
  UDID="$(xcrun simctl list devices available | grep -F "$NAME (" | head -1 | grep -Eo '[A-F0-9]{8}-([A-F0-9]{4}-){3}[A-F0-9]{12}')"
  [ -n "$UDID" ] || { echo "::error::no UDID for $NAME"; return 1; }
  xcrun simctl boot "$UDID" 2>/dev/null || true
  xcrun simctl bootstatus "$UDID" -b >/dev/null 2>&1 || true
  sleep 8
  xcrun simctl install "$UDID" "$APP" || { echo "::error::install failed on $NAME"; return 1; }
  dress
  xcrun simctl ui "$UDID" appearance light >/dev/null 2>&1 || true
  xcrun simctl launch "$UDID" ly.ulara.app >/dev/null 2>&1 || true
  sleep 6
  sweep "$NAME" PUBLIC "light"
  if [ "$DO_STUDENT" = yes ]; then
    xcrun simctl ui "$UDID" appearance dark >/dev/null 2>&1 || true
    sweep "$NAME" PUBLIC "dark"
    xcrun simctl ui "$UDID" appearance light >/dev/null 2>&1 || true
    xcrun simctl ui "$UDID" content_size extra-extra-extra-large >/dev/null 2>&1 || true
    sweep "$NAME" PUBLIC "axxl"
    xcrun simctl ui "$UDID" content_size medium >/dev/null 2>&1 || true
    # student journey against the leg-local backend (@test.ly seed), then the
    # student sweep. The LoginEvent row proves the login reached THIS backend.
    if "$MAESTRO" test .maestro/shots-role.yaml \
          -e EMAIL=student@test.ly -e PASSWORD=12345678 -e ROLE=STUDENT \
          -e SHOT="IOS-STUDENT-$SFX" \
        && node "$CAP/verify-login.js" student@test.ly; then
      sweep "$NAME" STUDENT "student"
    else
      echo "::error::iOS student journey failed on $NAME — logged-out evidence only"
      FAILS="$FAILS student:$NAME"
    fi
  fi
  xcrun simctl shutdown "$UDID" >/dev/null 2>&1 || true
}

run_device "$PHONE_SM" "sm" yes || FAILS="$FAILS phone_sm"
run_device "$PHONE_LG" "lg" no || FAILS="$FAILS phone_lg"
run_device "$PAD" "pad" no || FAILS="$FAILS pad"

cp -r "$HOME/.maestro/tests" shots/ios/maestro-debug 2>/dev/null || true
echo "capture-ios done: $(find shots/ios -name '*.png' | wc -l) pngs"
if [ -n "$FAILS" ]; then echo "::error::iOS capture failures:$FAILS"; exit 1; fi
