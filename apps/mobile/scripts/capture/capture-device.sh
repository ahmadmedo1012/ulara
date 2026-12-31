#!/usr/bin/env bash
# ═══════════════════════════════════════════════════════════════════════════
# r366 capture rig — capture-device.sh <DEVICE> <phone|tablet|extra>
#
# The per-device orchestrator, called as ONE line inside the
# android-emulator-runner script (each runner line is its own sh -c, so
# all state lives inside this script).
#
# Sequence: animations off → settle → install → cold/warm start timing →
# PUBLIC sweep (logged out) → the first-run tour (completes server-side
# for the student fixture) → the combo matrix per device class → one
# scroll recording → reset axes → logcat + maestro debug under shots/.
# ═══════════════════════════════════════════════════════════════════════════
set -u
DEVICE="${1:?device}"; SET="${2:?set}"
MAESTRO="$HOME/.maestro/bin/maestro"
APK="apps/mobile/android/app/build/outputs/apk/release/app-release.apk"
CAP="apps/mobile/scripts/capture"
mkdir -p "shots/$DEVICE"
SIZE_FAILS=""
COMBO_FAILS=""
# a combo that failed a login or an orientation fails the leg, at the end
combo() { bash "$CAP/capture-combo.sh" "$@" || COMBO_FAILS="$COMBO_FAILS $1"; }

adb shell settings put global window_animation_scale 0
adb shell settings put global transition_animation_scale 0
adb shell settings put global animator_duration_scale 0
# the launcher ANRs after every density/font change on this software-rendered
# emulator, and the dialog's Wait/Close buttons are pushed off-screen at
# font 2.0 (run 47534111935). Suppress system ANR/crash dialogs for the whole
# leg; the crash gate reads logcat, not dialogs, so it is unaffected.
adb shell settings put global hide_error_dialogs 1
# the launcher settle window (lane D forensics: software rendering ANRs
# the launcher on the first cold transition — give it room, revive later)
sleep 20
adb shell am broadcast -a android.intent.action.CLOSE_SYSTEM_DIALOGS >/dev/null 2>&1 || true
adb install -r "$APK" || { echo "::error::APK install failed ($DEVICE)"; exit 1; }

# the cold/warm start budget (am start -W WaitTime/TotalTime, ms)
adb shell am force-stop ly.ulara.app >/dev/null 2>&1 || true
adb shell am start -W -n ly.ulara.app/.MainActivity > "shots/$DEVICE/cold-start-$DEVICE.txt" 2>&1 || true
adb shell am force-stop ly.ulara.app >/dev/null 2>&1 || true
adb shell am start -W -n ly.ulara.app/.MainActivity > "shots/$DEVICE/warm-start-$DEVICE.txt" 2>&1 || true

# the PUBLIC sweep — logged out (auth facade, about, colleges, legal…)
bash "$CAP/capture-deeplinks.sh" PUBLIC "$DEVICE" || true

# r383: reanimated `entering=` content (the tour's title/body in
# onboarding.tsx) freezes at opacity 0 while animator_duration_scale is 0
# — restore it before the journeys so post-login screens actually render
# (the settle/install/PUBLIC phases above keep the scale-0 stability that
# lane D's forensics needed; window/transition stay 0).
adb shell settings put global animator_duration_scale 1

# the tour at the size-density extremes (phone leg only): 320x568 and
# 360x640 × font 1.0 and 2.0. Runs BEFORE the tour-completing flow below
# while the student fixture still OWES the tour — the flow logs in fresh,
# shoots the four screens and stops short of the completion CTA, so the
# tour stays owed and the main run completes it exactly as before. Small
# widths are phone-class; the tablet leg's tour evidence is the native
# size run below. Non-fatal: a capture failure here is a finding for the
# review sheet (the Maestro debug dump keeps the hierarchy), not a reason
# to burn the leg's base evidence.
if [ "$SET" = phone ]; then
  for SIZE in 320x568 360x640; do
    for FONT in 1.0 2.0; do
      TAGONB="$DEVICE-onboarding-${SIZE%x*}-f$FONT"
      adb shell wm size "$SIZE" >/dev/null 2>&1 || true
      adb shell wm density 160 >/dev/null 2>&1 || true   # 1 px = 1 dp (see the size matrix below)
      adb shell settings put system font_scale "$FONT" >/dev/null 2>&1
      "$MAESTRO" test apps/mobile/.maestro/shots-onboarding-size.yaml \
          -e EMAIL=student@test.ly -e PASSWORD=12345678 -e SHOT="$TAGONB" \
        || { echo "::error::onboarding size pass failed ($TAGONB)"; SIZE_FAILS="$SIZE_FAILS onboarding:$TAGONB"; }
    done
  done
  adb shell wm size reset >/dev/null 2>&1 || true
  adb shell wm density reset >/dev/null 2>&1 || true
  adb shell settings put system font_scale 1.0 >/dev/null 2>&1
fi

# the first-run tour shots — completes the tour server-side so no later
# login journey in this leg sees it again
# r383: on the tablet leg this flow includes the leg's first login — if it
# fails, every later shot on this leg is suspect. Fatal, same gate as
# capture-combo.sh, plus the backend LoginEvent proof before any shot is
# trusted. (On the phone leg the size-matrix logins above came first; the
# tour's own asserts gate this run the same way.)
"$MAESTRO" test apps/mobile/.maestro/shots-onboarding.yaml \
    -e EMAIL=student@test.ly -e PASSWORD=12345678 \
  || { echo "::error::onboarding flow failed — pre-login evidence only ($DEVICE)"; exit 1; }
NODE_PATH=tools/node_modules node apps/mobile/scripts/capture/verify-login.js student@test.ly || exit 1

case "$SET" in
  phone)
    combo "$DEVICE"           light 1.0 portrait  STUDENT,TEACHER,ADMIN,QUALITY,OWNER
    combo "$DEVICE-dark"      dark  1.0 portrait  STUDENT,TEACHER,OWNER
    combo "$DEVICE-font2"     light 2.0 portrait  STUDENT,TEACHER
    # landscape with ALL five roles — the side rail (>= 840 dp) mounts in
    # every role layout and only landscape reaches `expanded`
    combo "$DEVICE-landscape" light 1.0 landscape STUDENT,TEACHER,ADMIN,QUALITY,OWNER
    # the size-density matrix: HOME + calendar at 320/360 wide × font
    # 1.0/2.0, portrait locked (a minimum-WIDTH audit — the old single
    # 320 pass inherited the landscape combo's rotation lock). The
    # lightweight shots-size flow relaunches (session kept) and waits
    # for the STUDENT dashboard, then shots-calendar-size opens the
    # student calendar and shoots it only once it is verified on screen.
    # r422 B forensics (capture run 49106291365, pixel_5 Object leg):
    # ALL eight size combos failed at the same assert — the step-005
    # hierarchy + screenshot of the first failure (131310 shots-size)
    # show the OWNER dashboard («لوحة التحكم», tabs اللوحة/المستخدمون/
    # الحيّ/الإشعارات/الحكومة — no «الرئيسية» tab at all), because the
    # landscape combo above ends with OWNER and shots-role clearState
    # logins replace the session per role. The app was correct; the
    # persisted-session assumption was stale. Seed the student session
    # explicitly (the proven shots-role login, portrait, font 1.0)
    # before the matrix and fail fast if the seed does not land.
    adb shell settings put system accelerometer_rotation 0 >/dev/null 2>&1 || true
    adb shell settings put system user_rotation 0 >/dev/null 2>&1 || true
    adb shell settings put system font_scale 1.0 >/dev/null 2>&1
    adb shell cmd uimode night no >/dev/null 2>&1 || true
    sleep 3
    "$MAESTRO" test apps/mobile/.maestro/shots-role.yaml \
        -e EMAIL=student@test.ly -e PASSWORD=12345678 -e ROLE=STUDENT -e SHOT="$DEVICE-size-seed" \
      || { echo "::error::size-pass student session seed failed ($DEVICE) — shots-size assumes the student session persists"; exit 1; }
    NODE_PATH=tools/node_modules node apps/mobile/scripts/capture/verify-login.js student@test.ly || exit 1
    for SIZE in 320x568 360x640; do
      for FONT in 1.0 2.0; do
        TAGSIZE="$DEVICE-${SIZE%x*}-f$FONT"
        # change density/font while NOTHING is on screen: stop the app and
        # the launcher first, apply the axes, then let the launcher respawn
        # and settle BEFORE the app launches (a change under a live launcher
        # is what ANRs it).
        adb shell am force-stop ly.ulara.app >/dev/null 2>&1 || true
        adb shell am force-stop com.google.android.apps.nexuslauncher >/dev/null 2>&1 || true
        # `wm size` alone keeps the profile's density (pixel_5 = 440 dpi), so
        # 320x568 px is only ~116 dp wide: titles broke mid-word and the shots
        # were NOT a 320 dp audit (run 47545940771). Density 160 makes
        # 1 px = 1 dp, so the width in dp is exactly the width asked for.
        adb shell wm size "$SIZE" >/dev/null 2>&1 || true
        adb shell wm density 160 >/dev/null 2>&1 || true
        adb shell settings put system font_scale "$FONT" >/dev/null 2>&1
        adb shell settings put system accelerometer_rotation 0 >/dev/null 2>&1 || true
        adb shell settings put system user_rotation 0 >/dev/null 2>&1 || true
        adb shell input keyevent KEYCODE_HOME >/dev/null 2>&1 || true
        # bounded wait (<= 40 s) for the launcher process to be back, then a
        # fixed settle for its first frame at the new size
        for _ in $(seq 1 20); do
          [ -n "$(adb shell pidof com.google.android.apps.nexuslauncher 2>/dev/null | tr -d '\r')" ] && break
          sleep 2
        done
        sleep 10
        adb shell am broadcast -a android.intent.action.CLOSE_SYSTEM_DIALOGS >/dev/null 2>&1 || true
        "$MAESTRO" test apps/mobile/.maestro/shots-size.yaml -e SHOT="$TAGSIZE" \
          || { echo "::error::home size shot failed ($TAGSIZE)"; SIZE_FAILS="$SIZE_FAILS home:$TAGSIZE"; }
        # the calendar: navigated AND verified on screen by the flow (no
        # raw deep link + fixed sleep + blind screencap)
        "$MAESTRO" test apps/mobile/.maestro/shots-calendar-size.yaml -e SHOT="$TAGSIZE" \
          || { echo "::error::calendar size shot failed ($TAGSIZE) — not on screen, no evidence taken"; SIZE_FAILS="$SIZE_FAILS calendar:$TAGSIZE"; }
      done
    done
    adb shell wm size reset >/dev/null 2>&1 || true
    adb shell wm density reset >/dev/null 2>&1 || true
    adb shell settings put system font_scale 1.0 >/dev/null 2>&1
    ;;
  tablet)
    combo "$DEVICE"           light 1.0 portrait  STUDENT,TEACHER,ADMIN,QUALITY,OWNER
    combo "$DEVICE-dark"      dark  1.0 portrait  STUDENT,TEACHER
    # landscape with all five roles — the rail's only on-screen proof
    combo "$DEVICE-landscape" light 1.0 landscape STUDENT,TEACHER,ADMIN,QUALITY,OWNER
    ;;
  extra)
    combo "$DEVICE" light 1.0 portrait STUDENT,TEACHER,OWNER
    ;;
esac

# one scroll recording on the student dashboard (motion evidence)
adb shell am start -W -a android.intent.action.VIEW -d "ulara://student/dashboard" >/dev/null 2>&1
sleep 4
( adb shell screenrecord --time-limit 12 /sdcard/r366-rec.mp4 & \
    sleep 2; adb shell input swipe 540 1800 540 600 400; sleep 3; \
    adb shell input swipe 540 600 540 1800 400; sleep 9; \
    adb pull /sdcard/r366-rec.mp4 "shots/$DEVICE/scroll-$DEVICE.mp4" ) || true

# reset the axes for hygiene
adb shell settings put global hide_error_dialogs 0 >/dev/null 2>&1
adb shell wm size reset >/dev/null 2>&1 || true
adb shell wm density reset >/dev/null 2>&1 || true
adb shell settings put system font_scale 1.0 >/dev/null 2>&1
adb shell cmd uimode night no >/dev/null 2>&1
adb shell settings put system user_rotation 0 >/dev/null 2>&1

# forensics: logcat + maestro debug tree into the shots dir
timeout 60 adb logcat -d > "shots/$DEVICE/logcat-$DEVICE.txt" 2>&1 || true
# the crash buffer outlives main-buffer rotation; a failed read leaves no file,
# and the native gate treats that as missing evidence
timeout 60 adb logcat -b crash -d > "shots/$DEVICE/crash-buffer-$DEVICE.txt" \
  || rm -f "shots/$DEVICE/crash-buffer-$DEVICE.txt"
cp -r "$HOME/.maestro/tests" "shots/$DEVICE/maestro-debug" 2>/dev/null || true
echo "capture-device $DEVICE ($SET) done: $(find shots -name '*.png' | wc -l) pngs total"
# the size matrix is evidence the owner reviews: a combo that produced no
# on-screen shot fails the leg (after the forensics above are saved), it is
# never a silent pass
if [ -n "${SIZE_FAILS:-}" ]; then
  echo "::error::size matrix incomplete, failed combos:${SIZE_FAILS}"
fi
if [ -n "$COMBO_FAILS" ]; then
  echo "::error::capture combos incomplete:${COMBO_FAILS}"
fi
[ -z "${SIZE_FAILS:-}${COMBO_FAILS}" ] || exit 1
