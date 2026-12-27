#!/usr/bin/env bash
# Build the throwaway-signed on-device bracket APK with the runner SDK.
# Usage: build-bracket.sh OUTPUT.apk
set -euo pipefail
here=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)
platform="$ANDROID_HOME/platforms/android-34"
tools="$ANDROID_HOME/build-tools/34.0.0"
work=$(mktemp -d)
"$JAVA_HOME/bin/javac" -nowarn --release 8 -cp "$platform/android.jar" -d "$work/classes" "$here/Bracket.java"
"$tools/d8" --min-api 34 --lib "$platform/android.jar" --output "$work" "$work"/classes/ly/ulara/proof/*.class
"$tools/aapt2" link -o "$work/unsigned.apk" --manifest "$here/bracket.AndroidManifest.xml" -I "$platform/android.jar"
python3 -c 'import sys, zipfile; zipfile.ZipFile(sys.argv[1], "a").write(sys.argv[2], "classes.dex")' \
  "$work/unsigned.apk" "$work/classes.dex"
"$tools/zipalign" -f 4 "$work/unsigned.apk" "$work/aligned.apk"
"$JAVA_HOME/bin/keytool" -genkeypair -keystore "$work/key.p12" -storetype PKCS12 -storepass throwaway \
  -alias bracket -keyalg RSA -keysize 2048 -validity 2 -dname 'CN=Lecture Bracket, O=Disposable'
"$tools/apksigner" sign --ks "$work/key.p12" --ks-pass pass:throwaway --out "$1" "$work/aligned.apk"
rm -rf "$work"
