#!/usr/bin/env bash
# Compile the on-device bracket with the runner SDK. Usage: build-bracket.sh OUTPUT.jar
set -euo pipefail
here=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)
platform="$ANDROID_HOME/platforms/android-34"
work=$(mktemp -d)
"$JAVA_HOME/bin/javac" -nowarn --release 8 \
  -cp "$platform/android.jar:$platform/uiautomator.jar:$platform/optional/android.test.base.jar" \
  -d "$work" "$here/LectureBracket.java"
"$ANDROID_HOME/build-tools/34.0.0/d8" --min-api 34 --lib "$platform/android.jar" \
  --classpath "$platform/uiautomator.jar" --classpath "$platform/optional/android.test.base.jar" \
  --output "$1" "$work/LectureBracket.class"
rm -rf "$work"
