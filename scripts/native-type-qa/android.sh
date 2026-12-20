#!/usr/bin/env bash
set -euo pipefail
apk="${1:?Expected APK path}"
out="${2:?Expected evidence directory}"
app=ly.ulara.app
mkdir -p "$out"
trap 'adb logcat -d -s AndroidRuntime ReactNativeJS ExpoModulesCore > "$out/device.log" 2>&1 || true' EXIT
adb install "$apk" > "$out/install.txt"
adb shell cmd connectivity airplane-mode enable
adb shell svc wifi disable
adb shell svc data disable
adb shell settings get global airplane_mode_on | tr -d '\r' | tee "$out/airplane-mode.txt" | grep -qx 1
adb shell settings put global window_animation_scale 0
adb shell settings put global transition_animation_scale 0
adb shell settings put global animator_duration_scale 0
adb shell cmd uimode night no
adb shell settings put system font_scale 1.0

start() {
  adb shell am force-stop "$app"
  adb shell am start -W -a android.intent.action.VIEW -n "$app/.MainActivity" \
    -d "ulara://dev-gallery?panel=$1" > "$out/$2-start.txt"
  grep -q '^Status: ok' "$out/$2-start.txt"
}
ui() {
  adb shell uiautomator dump /sdcard/ulara-native-type-qa.xml >/dev/null 2>&1 &&
    adb shell cat /sdcard/ulara-native-type-qa.xml > "$out/$1.xml"
}
png() {
  adb exec-out screencap -p > "$out/$1.png"
  test -s "$out/$1.png"
}
await_marker() {
  local label=$1 expected=$2 attempt
  for attempt in $(seq 1 12); do
    if ui "$label" && grep -Eq "$expected" "$out/$label.xml"; then
      png "$label"
      return 0
    fi
    sleep 1
  done
  png "$label" || true
  echo "::error::Missing rendered marker for $label: $expected"
  return 1
}
# RN applies the baked RTL preference on the next native start, not on the
# first-ever LTR launch. Collect that first frame separately, then require RTL.
start type first-install-offline
await_marker first-install-offline 'QA_READY_type_light_1\.00_(rtl|ltr)_yes'
for theme in light dark; do
  if [ "$theme" = light ]; then adb shell cmd uimode night no; else adb shell cmd uimode night yes; fi
  for scale in 1.0 2.0; do
    adb shell settings put system font_scale "$scale"
    adb shell settings get system font_scale | tr -d '\r' | grep -Fx "$scale"
    label="type-$theme-$scale"
    start type "$label"
    await_marker "$label" "QA_READY_type_${theme}_${scale%%.*}\\.00_rtl_yes"
  done
  label="image-$theme-2.0"
  start image "$label"
  await_marker "$label" "QA_READY_image_${theme}_2\\.00_rtl_yes"
done

if ! adb shell cmd package resolve-activity --brief -a android.intent.action.VIEW -t application/pdf \
    | tee "$out/pdf-handler.txt" | grep -q '/'; then
  echo 'PDF preview blocked: the chosen emulator image advertises no system PDF handler.' | tee "$out/pdf-result.txt"
  exit 1
fi
start pdf pdf-dark-2.0
pdf_opened=false
for attempt in $(seq 1 12); do
  adb shell dumpsys activity activities | grep -E 'mResumedActivity|topResumedActivity' > "$out/pdf-activity.txt" || true
  if grep -Eq '([A-Za-z0-9_]+\.)+[A-Za-z0-9_]+/' "$out/pdf-activity.txt" &&
    ! grep -q "$app/" "$out/pdf-activity.txt" &&
    ui pdf-dark-2.0; then
    pdf_opened=true
    break
  fi
  if ui pdf-dark-2.0 && grep -q QA_PDF_failed "$out/pdf-dark-2.0.xml"; then break; fi
  sleep 1
done
png pdf-dark-2.0
if [ "$pdf_opened" != true ]; then
  echo 'PDF preview blocked: no external viewer became foreground.' | tee "$out/pdf-result.txt"
  exit 1
fi
echo 'A PDF-handling activity became foreground; inspect the PNG for page pixels, not just viewer chrome.' | tee "$out/pdf-result.txt"
