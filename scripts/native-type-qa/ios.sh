#!/usr/bin/env bash
set -euo pipefail
app="${1:?Expected simulator .app path}"
out="${2:?Expected evidence directory}"
mkdir -p "$out"
bid=$(/usr/libexec/PlistBuddy -c 'Print CFBundleIdentifier' "$app/Info.plist")
xcrun simctl list devices available -j > "$out/devices.json"
udid=$(node - "$out/devices.json" <<'N7WR'
const data = require('node:fs').readFileSync(process.argv[2], 'utf8');
const devices = Object.entries(JSON.parse(data).devices).filter(([runtime]) => runtime.includes('.iOS-'))
  .reverse().flatMap(([, devices]) => devices).filter(device => device.isAvailable && device.name.startsWith('iPhone'));
const chosen = ['iPhone 16e', 'iPhone 17 Pro', 'iPhone 16 Pro', 'iPhone 15']
  .map(name => devices.find(device => device.name === name)).find(Boolean) ?? devices[0];
if (!chosen) process.exit(1);
console.log(chosen.udid);
N7WR
)
trap 'xcrun simctl shutdown "$udid" || true' EXIT
xcrun simctl boot "$udid"
xcrun simctl bootstatus "$udid" -b
xcrun simctl install "$udid" "$app"
container=$(xcrun simctl get_app_container "$udid" "$bid" data)
marker="$container/Documents/native-type-qa.json"

start() {
  xcrun simctl terminate "$udid" "$bid" 2>/dev/null || true
  rm -f "$marker"
  xcrun simctl openurl "$udid" "ulara://dev-gallery?panel=$1"
}
await_marker() {
  local panel=$1 theme=$2 label=$3 direction=$4 size=$5 pdf=${6:-any} i
  for i in $(seq 1 40); do
    if node - "$marker" "$panel" "$theme" "$direction" "$size" "$pdf" <<'W4PN'
const fs = require('node:fs');
const [path, panel, theme, direction, size, pdf] = process.argv.slice(2);
try {
  const out = JSON.parse(fs.readFileSync(path, 'utf8'));
  process.exit(out.panel === panel && out.theme === theme &&
    (direction !== 'rtl' || out.rtl) && (size !== 'large' || out.fontScale >= 2) &&
    (pdf !== 'presented' || out.pdfState === 'returned') &&
    out.loadedFonts === out.expectedFonts && out.expectedFonts === 9 ? 0 : 1);
} catch { process.exit(1); }
W4PN
    then
      cp "$marker" "$out/$label.json"
      return 0
    fi
    sleep 1
  done
  [ ! -f "$marker" ] || cp "$marker" "$out/$label.json"
  echo "::error::Native type QA readiness marker didn't match for $label"
  return 1
}
png() { xcrun simctl io "$udid" screenshot "$out/$1.png"; test -s "$out/$1.png"; }

xcrun simctl ui "$udid" appearance light
xcrun simctl ui "$udid" content_size large
start type
await_marker type light first-install-offline any normal
png first-install-offline
for theme in light dark; do
  xcrun simctl ui "$udid" appearance "$theme"
  for size in normal large; do
    if [ "$size" = normal ]; then category=large; else category=accessibility-extra-extra-large; fi
    xcrun simctl ui "$udid" content_size "$category"
    label="type-$theme-$size"
    start type
    await_marker type "$theme" "$label" rtl "$size" || { png "$label"; exit 1; }
    png "$label"
  done
  label="image-$theme-large"
  start image
  await_marker image "$theme" "$label" rtl large || { png "$label"; exit 1; }
  png "$label"
done
start pdf
await_marker pdf dark pdf-dark-large rtl large presented || { png pdf-dark-large; exit 1; }
# File.preview resolves after Quick Look presents. Visual review must still
# confirm the PDF page pixels, not just the controller chrome.
png pdf-dark-large
cp "$marker" "$out/pdf-dark-large.json"
node -e 'const state = require(process.argv[1]); if (state.pdfState === "failed") process.exit(1)' "$out/pdf-dark-large.json"
