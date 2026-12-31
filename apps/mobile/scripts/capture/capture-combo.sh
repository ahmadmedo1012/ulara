#!/usr/bin/env bash
# ═══════════════════════════════════════════════════════════════════════════
# r366 capture rig — capture-combo.sh <TAG> <light|dark> <1.0|2.0> <portrait|landscape> <ROLE[,ROLE...]>
#
# ONE device combo: configures the emulator (theme / font scale /
# orientation), then per ROLE: the Maestro login journey (lands on the
# role home, screenshots HOME-$ROLE-$TAG) followed by that role's
# deep-link sweep.
#
# Role → seeded account mapping (backend/src/modules/auth/test-accounts.data.ts):
#   STUDENT→student@test.ly TEACHER→teacher@test.ly ADMIN→registrar@test.ly
#   QUALITY→quality@test.ly OWNER→owner@test.ly   (password 12345678)
# ═══════════════════════════════════════════════════════════════════════════
set -u
TAG="${1:?tag}"; THEME="${2:?theme}"; FONT="${3:?font}"; ORIENT="${4:?orient}"; ROLES="${5:?roles csv}"
MAESTRO="$HOME/.maestro/bin/maestro"

# theme
if [ "$THEME" = dark ]; then adb shell cmd uimode night yes >/dev/null 2>&1
else adb shell cmd uimode night no >/dev/null 2>&1; fi
# font scale
adb shell settings put system font_scale "$FONT" >/dev/null 2>&1
# orientation. Which rotation index is landscape depends on the device's
# natural orientation (a phone is portrait at 0; run 52888765003's
# pixel_tablet stayed 1600x2560 at 1), so try rotations and believe only
# the size the display reports.
cur_size() { adb shell dumpsys window displays | grep -oE "cur=[0-9]+x[0-9]+" | head -1 | cut -d= -f2; }
is_oriented() {
  local s w h; s=$(cur_size); w=${s%x*}; h=${s#*x}
  [ -n "$s" ] || return 1
  if [ "$ORIENT" = landscape ]; then [ "$w" -gt "$h" ]; else [ "$h" -gt "$w" ]; fi
}
orient() {
  local r
  adb shell settings put system accelerometer_rotation 0 >/dev/null 2>&1
  is_oriented && return 0
  for r in 0 1 3; do
    adb shell wm user-rotation lock "$r" >/dev/null 2>&1
    sleep 3
    is_oriented && return 0
  done
  return 1
}
orient || echo "$TAG: not $ORIENT before login ($(cur_size)); checked again before the sweep"
sleep 3
adb shell am broadcast -a android.intent.action.CLOSE_SYSTEM_DIALOGS >/dev/null 2>&1 || true

FAILED=0
for ROLE in $(echo "$ROLES" | tr ',' ' '); do
  case "$ROLE" in
    ADMIN)   EMAIL="registrar@test.ly" ;;
    QUALITY) EMAIL="quality@test.ly" ;;
    OWNER)   EMAIL="owner@test.ly" ;;
    *)       EMAIL="$(echo "$ROLE" | tr 'A-Z' 'a-z')@test.ly" ;;
  esac
  SHOT="$ROLE-$TAG"
  echo "── capture-combo $TAG: $ROLE ($EMAIL)"
  # r383: the login journey is the GATE for this leg — if login or the
  # role-home assertion failed, every shot below is a pre-login screen and
  # the leg must fail loudly (run 46589277363 marked all legs SUCCESS with
  # zero interior evidence because this used to be a warning).
  "$MAESTRO" test apps/mobile/.maestro/shots-role.yaml \
      -e EMAIL="$EMAIL" -e PASSWORD=12345678 -e ROLE="$ROLE" -e SHOT="$SHOT" \
    || { echo "::error::login journey failed for $ROLE ($TAG) — the shots from this leg are NOT interior evidence"; FAILED=1; continue; }
  # r383: a shot is only trustworthy when the backend actually RECORDED the
  # login — require a successful LoginEvent row for this email on the leg's
  # own seeded backend before the deeplink sweep (and its shots) can run.
  NODE_PATH=tools/node_modules node apps/mobile/scripts/capture/verify-login.js "$EMAIL" || { FAILED=1; continue; }
  # The device reports rotation 0 after the login journey (likely Maestro
  # restoring it), so set the orientation again. A role that cannot be put in
  # the requested orientation gets no shots: none is better than mislabelled.
  if ! orient; then
    echo "::error::$TAG $ROLE: display is $(cur_size), not $ORIENT; sweep skipped"
    FAILED=1
    continue
  fi
  if [ "$ORIENT" = landscape ]; then
    mkdir -p "shots/$TAG/$ROLE"
    adb exec-out screencap -p > "shots/$TAG/$ROLE/home-landscape.png" 2>/dev/null
  fi
  # record what the device reports right before the sweep
  { echo "requested=$ORIENT"
    echo "user_rotation=$(adb shell settings get system user_rotation)"
    echo "accelerometer_rotation=$(adb shell settings get system accelerometer_rotation)"
    adb shell dumpsys window displays | grep -E "cur=|mRotation|mCurrentRotation|mUserRotation|[Oo]rientation" | head -40
  } > "shots/rotation-$TAG-$ROLE.txt" 2>&1 || true
  bash apps/mobile/scripts/capture/capture-deeplinks.sh "$ROLE" "$TAG" || true
  # the sweep launches screens of its own: check the pixels, not the setting
  python3 apps/mobile/scripts/capture/check-orientation.py "$ORIENT" "shots/$TAG/$ROLE" || FAILED=1
done
echo "capture-combo $TAG done"
exit "$FAILED"
