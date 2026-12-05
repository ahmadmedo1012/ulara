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

# A2-10 (002-app-world-class): the cold-start budget — TTFD p50 over 20 rig
# cold starts, judged against the ≤ 2,500 ms target. The single cold/warm
# pair above stays (the forensics files the baseline quotes); this loop is
# the robust statistic. Phone leg ONLY: pixel_5 is the canonical cold-start
# seat (the baseline numbers are pixel_5), and 20 extra starts on the
# tablet leg would buy minutes, not information. Measured logged-out (fresh
# install, before any sweep) — the same state the baseline measured.
# am start -W TotalTime is the launch-to-first-frame convention the whole
# rig already uses; swiftshader caveat is recorded with the number.
if [ "$SET" = phone ]; then
  RUNS=20
  i=1
  while [ "$i" -le "$RUNS" ]; do
    adb shell am force-stop ly.ulara.app >/dev/null 2>&1 || true
    sleep 1
    adb shell am start -W -n ly.ulara.app/.MainActivity > "shots/$DEVICE/cold-run-$(printf '%02d' "$i")-$DEVICE.txt" 2>&1 || true
    sleep 2
    i=$((i + 1))
  done
  # p50 = 10th value of the 20 sorted TotalTimes; awk keeps only numbers.
  for f in "shots/$DEVICE"/cold-run-*$DEVICE.txt; do
    grep -o 'TotalTime: [0-9]*' "$f" | awk '{print $2}'
  done | sort -n > "shots/$DEVICE/cold-times-sorted-$DEVICE.txt"
  P50=$(awk 'NR==10 {print; exit}' "shots/$DEVICE/cold-times-sorted-$DEVICE.txt")
  {
    echo "device=$DEVICE runs=$RUNS"
    echo "sorted_ms: $(tr '\n' ' ' < "shots/$DEVICE/cold-times-sorted-$DEVICE.txt")"
    echo "p50_ms=$P50"
    echo "target_ms=2500"
    if [ -n "$P50" ] && [ "$P50" -le 2500 ]; then
      echo "judgement=PASS (p50 <= target)"
    else
      echo "judgement=FINDING (p50 > 2500 target — swiftshader emulator caveat applies; record in PHASES.md, never hide)"
    fi
  } > "shots/$DEVICE/cold-p50-$DEVICE.txt"
  echo "::notice::A2-10 cold p50 ($DEVICE): ${P50:-missing} ms — see cold-p50-$DEVICE.txt in the artifact"
fi

# the PUBLIC sweep — logged out (auth facade, about, colleges, legal…)
bash "$CAP/capture-deeplinks.sh" PUBLIC "$DEVICE" || true

# A3-15 (002-app-world-class): the auth family's appearance matrix. The
# PUBLIC sweep carries the whole auth set (facade, login, register,
# forgot, reset, onboarding, select-institution) — but the pass above
# runs in the default light/1.0 state only. The phone leg re-runs the
# PUBLIC sweep in the remaining three theme×font combos so the auth
# family's before/after sheets exist in all four: light/1.0, dark/1.0,
# light/2.0, dark/2.0. Minutes-honest: three extra ~2-3 min sweeps on the
# phone leg buy the full matrix; the tablet keeps its default-state pass.
if [ "$SET" = phone ]; then
  adb shell cmd uimode night yes >/dev/null 2>&1
  bash "$CAP/capture-deeplinks.sh" PUBLIC "$DEVICE-dark" || true
  adb shell cmd uimode night no >/dev/null 2>&1
  adb shell settings put system font_scale 2.0 >/dev/null 2>&1
  bash "$CAP/capture-deeplinks.sh" PUBLIC "$DEVICE-font2" || true
  adb shell cmd uimode night yes >/dev/null 2>&1
  bash "$CAP/capture-deeplinks.sh" PUBLIC "$DEVICE-darkfont2" || true
  adb shell cmd uimode night no >/dev/null 2>&1
  adb shell settings put system font_scale 1.0 >/dev/null 2>&1
  sleep 2
fi

# A9-04 (002-app-world-class): the OS increased-contrast pass — the
# accessibility "high contrast text" setting on, the PUBLIC set (auth
# family + shared surfaces) re-shot; hairlines and text must stay visible
# (no invisible seats at the OS contrast boost). Phone leg only; the
# setting is restored immediately after.
if [ "$SET" = phone ]; then
  adb shell settings put secure high_text_contrast_enabled 1 >/dev/null 2>&1 || true
  sleep 2
  bash "$CAP/capture-deeplinks.sh" PUBLIC "$DEVICE-contrast" || true
  adb shell settings put secure high_text_contrast_enabled 0 >/dev/null 2>&1 || true
  sleep 2
fi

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
      adb shell settings put system font_scale "$FONT" >/dev/null 2>&1
      "$MAESTRO" test apps/mobile/.maestro/shots-onboarding-size.yaml \
          -e EMAIL=student@test.ly -e PASSWORD=12345678 -e SHOT="$TAGONB" \
        || echo "::warning::onboarding size pass failed ($TAGONB) — the missed combo is a review finding"
    done
  done
  adb shell wm size reset >/dev/null 2>&1 || true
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
    bash "$CAP/capture-combo.sh" "$DEVICE"           light 1.0 portrait  STUDENT,TEACHER,ADMIN,QUALITY,OWNER
    bash "$CAP/capture-combo.sh" "$DEVICE-dark"      dark  1.0 portrait  STUDENT,TEACHER,OWNER
    bash "$CAP/capture-combo.sh" "$DEVICE-font2"     light 2.0 portrait  STUDENT,TEACHER,ADMIN,QUALITY,OWNER
    # landscape with ALL five roles — the side rail (>= 840 dp) mounts in
    # every role layout and only landscape reaches `expanded`
    bash "$CAP/capture-combo.sh" "$DEVICE-landscape" light 1.0 landscape STUDENT,TEACHER,ADMIN,QUALITY,OWNER
    # the size-density matrix: HOME + calendar at 320/360 wide × font
    # 1.0/2.0, portrait locked (a minimum-WIDTH audit — the old single
    # 320 pass inherited the landscape combo's rotation lock). The
    # session persists from the combo legs; the lightweight shots-size
    # flow relaunches and waits for the dashboard, then shots-calendar-size
    # opens the calendar and shoots it only once it is verified on screen.
    for SIZE in 320x568 360x640; do
      for FONT in 1.0 2.0; do
        TAGSIZE="$DEVICE-${SIZE%x*}-f$FONT"
        # change density/font while NOTHING is on screen: stop the app and
        # the launcher first, apply the axes, then let the launcher respawn
        # and settle BEFORE the app launches (a change under a live launcher
        # is what ANRs it).
        adb shell am force-stop ly.ulara.app >/dev/null 2>&1 || true
        adb shell am force-stop com.google.android.apps.nexuslauncher >/dev/null 2>&1 || true
        adb shell wm size "$SIZE" >/dev/null 2>&1 || true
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
          || echo "::warning::home size shot failed ($TAGSIZE)"
        # the calendar: navigated AND verified on screen by the flow (no
        # raw deep link + fixed sleep + blind screencap)
        "$MAESTRO" test apps/mobile/.maestro/shots-calendar-size.yaml -e SHOT="$TAGSIZE" \
          || echo "::warning::calendar size shot failed ($TAGSIZE) — not on screen, no evidence taken"
      done
    done
    adb shell wm size reset >/dev/null 2>&1 || true
    adb shell settings put system font_scale 1.0 >/dev/null 2>&1
    ;;
  tablet)
    bash "$CAP/capture-combo.sh" "$DEVICE"           light 1.0 portrait  STUDENT,TEACHER,ADMIN,QUALITY,OWNER
    bash "$CAP/capture-combo.sh" "$DEVICE-dark"      dark  1.0 portrait  STUDENT,TEACHER
    # landscape with all five roles — the rail's only on-screen proof
    bash "$CAP/capture-combo.sh" "$DEVICE-landscape" light 1.0 landscape STUDENT,TEACHER,ADMIN,QUALITY,OWNER
    ;;
  extra)
    bash "$CAP/capture-combo.sh" "$DEVICE" light 1.0 portrait STUDENT,TEACHER,OWNER
    ;;
esac

# ── 002-app-world-class A1-18/A1-19: offline + slow-network legs ──────
# The OWNER session persists from the combo legs (the landscape combo
# ends on OWNER). The offline leg proves the honest offline banner/state
# on real screens with networking actually OFF; the slow leg proves the
# cold start under a throttled link (edge). Every axis is restored.
if [ "$SET" = "phone" ]; then
  adb shell svc wifi disable >/dev/null 2>&1 || true
  adb shell svc data disable >/dev/null 2>&1 || true
  sleep 3
  bash "$CAP/capture-deeplinks.sh" OFFLINE "$DEVICE-offline" || true
  adb shell svc wifi enable >/dev/null 2>&1 || true
  adb shell svc data enable >/dev/null 2>&1 || true
  sleep 3

  adb emu network speed edge >/dev/null 2>&1 || true
  sleep 2
  adb shell am force-stop ly.ulara.app >/dev/null 2>&1 || true
  sleep 1
  adb shell am start -W -n ly.ulara.app/.MainActivity > "shots/$DEVICE/cold-start-$DEVICE-slow-network.txt" 2>&1 || true
  sleep 3
  adb exec-out screencap -p > "shots/$DEVICE-offline/cold-start-slow-network.png" 2>/dev/null || true
  adb emu network speed full >/dev/null 2>&1 || true
fi

# one scroll recording on the student dashboard (motion evidence)
adb shell am start -W -a android.intent.action.VIEW -d "ulara://student/dashboard" >/dev/null 2>&1
sleep 4
# ── A1-14: bounded retry ONLY on the network-fragile forensics pull
# (adb pipes drop under load; the login journey stays a HARD gate —
# no retry there by law). Failure names stay distinct per attempt.
( adb shell screenrecord --time-limit 12 /sdcard/r366-rec.mp4 & \
    sleep 2; adb shell input swipe 540 1800 540 600 400; sleep 3; \
    adb shell input swipe 540 600 540 1800 400; sleep 9; \
    for ATTEMPT in 1 2; do
      adb pull /sdcard/r366-rec.mp4 "shots/$DEVICE/scroll-$DEVICE.mp4" && break
      echo "::warning::gate=cap:scroll-pull attempt $ATTEMPT failed — retrying once"
      sleep 2
    done ) || true

# ── A5-53 (002-app-world-class): the memory-flat long-scroll proof.
# The student dashboard's FlashList v2 scroller is driven through 6
# full-screen swipes (down through the whole composition, then back),
# and PSS is sampled before / mid / after — a list that grows rows in
# memory shows an ascending tail; a recycled one stays flat. The three
# numbers land in the artifact next to the scroll recording.
if [ "$SET" = phone ]; then
  adb shell am start -W -a android.intent.action.VIEW -d "ulara://student/dashboard" >/dev/null 2>&1
  sleep 4
  {
    echo "device=$DEVICE seat=student-dashboard swipes=6+6"
    echo "pss_before_kb=$(adb shell dumpsys meminfo ly.ulara.app | awk '/TOTAL PSS:/ {print $2; exit}')"
    for i in 1 2 3 4 5 6; do adb shell input swipe 540 1900 540 400 300; sleep 1; done
    echo "pss_mid_kb=$(adb shell dumpsys meminfo ly.ulara.app | awk '/TOTAL PSS:/ {print $2; exit}')"
    for i in 1 2 3 4 5 6; do adb shell input swipe 540 400 540 1900 300; sleep 1; done
    sleep 2
    echo "pss_after_kb=$(adb shell dumpsys meminfo ly.ulara.app | awk '/TOTAL PSS:/ {print $2; exit}')"
    echo "judgement=flat when pss_after ≈ pss_before (± 15%); an ascending tail = FINDING"
  } > "shots/$DEVICE/mem-scroll-$DEVICE.txt"
fi

# ── A10-08 (002-app-world-class): the 60fps scroll proof — gfxinfo
# framestats around a scroll burst on the student dashboard. The
# histogram + percentiles land in the artifact; the swiftshader caveat
# rides the number (software GPU — real hardware is faster; the target
# is judged with the caveat recorded, A2-10's convention).
if [ "$SET" = phone ]; then
  adb shell am start -W -a android.intent.action.VIEW -d "ulara://student/dashboard" >/dev/null 2>&1
  sleep 4
  adb shell dumpsys gfxinfo ly.ulara.app reset >/dev/null 2>&1 || true
  for i in 1 2 3 4 5 6; do adb shell input swipe 540 1900 540 400 300; sleep 1; done
  for i in 1 2 3 4 5 6; do adb shell input swipe 540 400 540 1900 300; sleep 1; done
  {
    echo "device=$DEVICE seat=student-dashboard instrument=dumpsys-gfxinfo-framestats swipes=6+6"
    echo "swiftshader_caveat=software GPU — slower than real hardware; the number is the EMULATOR baseline"
    adb shell dumpsys gfxinfo ly.ulara.app | sed -n '/Total frames rendered/,/95th percentile/p'
    echo "judgement=60fps window 16.7ms — jank% + 90th/95th percentiles recorded before/after in PHASES.md"
  } > "shots/$DEVICE/fps-scroll-$DEVICE.txt" 2>&1
  echo "::notice::A10-08 fps framestats ($DEVICE) captured — see fps-scroll-$DEVICE.txt"
fi

# ── A10-10: the motion capture set (swipe reveal + sheet open/close) —
# non-fatal: the seats ride live fixture data; a missed seat is a
# review finding, never a faked screenshot.
"$MAESTRO" test apps/mobile/.maestro/shots-motion.yaml \
    -e EMAIL=student@test.ly -e PASSWORD=12345678 \
  || echo "::warning::gate=cap:motion-sheets — a motion seat missed on $DEVICE (fixture data may lack an unread alert) — review finding"

# ── A13-12 (002-app-world-class): the OS reduce-motion leg — animation
# scales 0, then the dashboard renders and gets captured. Nothing frozen
# / blank: the entrance kit is double-gated (the app hook + the emulator
# gate) and the rest of the motion is the finger. The screenshot is the
# evidence; the flows' anchors (home-student seat) are the verdict.
adb shell settings put global window_animation_scale 0 >/dev/null 2>&1 || true
adb shell settings put global transition_animation_scale 0 >/dev/null 2>&1 || true
adb shell settings put global animator_duration_scale 0 >/dev/null 2>&1 || true
sleep 1
adb shell am force-stop ly.ulara.app >/dev/null 2>&1 || true
sleep 1
adb shell am start -W -a android.intent.action.VIEW -d "ulara://student/dashboard" >/dev/null 2>&1
sleep 4
adb exec-out screencap -p > "shots/$DEVICE/REDUCED-MOTION-DASH.png" 2>/dev/null || true
adb shell settings put global window_animation_scale 1 >/dev/null 2>&1 || true
adb shell settings put global transition_animation_scale 1 >/dev/null 2>&1 || true
adb shell settings put global animator_duration_scale 1 >/dev/null 2>&1 || true

# reset the axes for hygiene
adb shell settings put global hide_error_dialogs 0 >/dev/null 2>&1
adb shell wm size reset >/dev/null 2>&1 || true
adb shell settings put system font_scale 1.0 >/dev/null 2>&1
adb shell cmd uimode night no >/dev/null 2>&1
adb shell settings put system user_rotation 0 >/dev/null 2>&1

# forensics: logcat + maestro debug tree into the shots dir
for ATTEMPT in 1 2; do
  timeout 60 adb logcat -d > "shots/$DEVICE/logcat-$DEVICE.txt" 2>&1 && break
  echo "::warning::gate=cap:logcat attempt $ATTEMPT failed — retrying once"
  sleep 2
done || true
cp -r "$HOME/.maestro/tests" "shots/$DEVICE/maestro-debug" 2>/dev/null || true
echo "capture-device $DEVICE ($SET) done: $(find shots -name '*.png' | wc -l) pngs total"
