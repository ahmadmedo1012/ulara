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
# orientation (locked to the requested rotation)
adb shell settings put system accelerometer_rotation 0 >/dev/null 2>&1
if [ "$ORIENT" = landscape ]; then adb shell settings put system user_rotation 1 >/dev/null 2>&1
else adb shell settings put system user_rotation 0 >/dev/null 2>&1; fi
sleep 3
adb shell am broadcast -a android.intent.action.CLOSE_SYSTEM_DIALOGS >/dev/null 2>&1 || true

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
    || { echo "::error::login journey failed for $ROLE ($TAG) — the shots from this leg are NOT interior evidence"; exit 1; }
  # r383: a shot is only trustworthy when the backend actually RECORDED the
  # login — require a successful LoginEvent row for this email on the leg's
  # own seeded backend before the deeplink sweep (and its shots) can run.
  NODE_PATH=tools/node_modules node apps/mobile/scripts/capture/verify-login.js "$EMAIL" || exit 1
  # The device reports rotation 0 after the login journey (likely Maestro
  # restoring it), so lock landscape again before the sweep. The HOME shot
  # taken inside the flow is still portrait; this one replaces no file.
  if [ "$ORIENT" = landscape ]; then
    adb shell settings put system accelerometer_rotation 0 >/dev/null 2>&1
    adb shell wm user-rotation lock 1 >/dev/null 2>&1
    sleep 3
    mkdir -p "shots/$TAG/$ROLE"
    adb exec-out screencap -p > "shots/$TAG/$ROLE/home-landscape.png" 2>/dev/null
    SIZE_NOW=$(adb shell dumpsys window displays | grep -oE "cur=[0-9]+x[0-9]+" | head -1)
    W=${SIZE_NOW#cur=}; H=${W#*x}; W=${W%x*}
    [ "${W:-0}" -gt "${H:-0}" ] || echo "::error::$TAG $ROLE is not landscape (${SIZE_NOW:-unknown}); do not count these shots as landscape"
  fi
  # record what the device reports right before the sweep
  { echo "requested=$ORIENT"
    echo "user_rotation=$(adb shell settings get system user_rotation)"
    echo "accelerometer_rotation=$(adb shell settings get system accelerometer_rotation)"
    adb shell dumpsys window displays | grep -E "cur=|mRotation|mCurrentRotation|mUserRotation|[Oo]rientation" | head -40
  } > "shots/rotation-$TAG-$ROLE.txt" 2>&1 || true
  bash apps/mobile/scripts/capture/capture-deeplinks.sh "$ROLE" "$TAG" || true
done
echo "capture-combo $TAG done"
