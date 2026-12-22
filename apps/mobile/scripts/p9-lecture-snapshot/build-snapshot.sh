#!/usr/bin/env bash
# Build an ephemeral instrumented UI-tree reader for the disposable API-34 runner.
set -euo pipefail
source_dir=$(cd "$(dirname "$0")" && pwd)
output=${1:?output APK path}
sdk=${ANDROID_HOME:?Android SDK required}
platform="$sdk/platforms/android-34/android.jar"
build_tools="$sdk/build-tools/34.0.0"
test -f "$platform"
for exe in aapt2 d8 zipalign apksigner; do test -x "$build_tools/$exe"; done
umask 077
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
mkdir "$work/classes" "$work/dex"
javac --release 8 -classpath "$platform" -d "$work/classes" "$source_dir/Snapshot.java"
"$build_tools/d8" --lib "$platform" --min-api 34 --output "$work/dex" \
  "$work/classes/ly/ulara/ciprobe/Snapshot.class"
"$build_tools/aapt2" link -I "$platform" --manifest "$source_dir/AndroidManifest.xml" -o "$work/unsigned.apk"
(cd "$work/dex" && zip -q "$work/unsigned.apk" classes.dex)
"$build_tools/zipalign" -f 4 "$work/unsigned.apk" "$work/aligned.apk"
openssl rand -hex 16 > "$work/keypass"
keytool -genkeypair -keystore "$work/snapshot.p12" -storepass:file "$work/keypass" -keypass:file "$work/keypass" \
  -alias ci-probe -keyalg RSA -keysize 2048 -validity 2 -dname 'CN=Disposable Android CI' > /dev/null 2>&1
"$build_tools/apksigner" sign --ks "$work/snapshot.p12" --ks-pass "file:$work/keypass" \
  --out "$output" "$work/aligned.apk"
"$build_tools/apksigner" verify --min-sdk-version 34 "$output"
