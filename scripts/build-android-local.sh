#!/usr/bin/env bash
# ═══════════════════════════════════════════════════════════════════════
# build-android-local.sh — R340 T-M5: the Android LOCAL build path.
#
# Builds a release APK of apps/mobile on YOUR machine — no EAS quota, no
# CI minutes. Full documentation: docs/mobile/ANDROID-LOCAL.md.
#
# What it does (idempotent — safe to re-run end to end):
#   0. Preflight: JDK 17+ · Android SDK (ANDROID_HOME) · Node 20+ · deps.
#      FAILS LOUD on anything missing, printing exactly what to install.
#      It NEVER auto-downloads the Android SDK or accepts licenses for you.
#   1. npx expo prebuild -p android --no-install   (clean regen of android/)
#      → restores the repo's committed `android`/`ios` npm scripts that
#        prebuild rewrites to `expo run:*` (repo state stays clean).
#   2. Materializes android/key.properties from ULARA_ANDROID_* env vars
#      and patches android/app/build.gradle with a release signingConfig
#      (the SDK-58 prebuild template release-signs with the DEBUG keystore —
#      see the patcher's drift checks).
#   3. cd android && ./gradlew assembleRelease
#   4. Prints the APK path (…/android/app/build/outputs/apk/release/).
#
# Keystore env vars (release signing; see §Keystore generation below):
#   ULARA_ANDROID_KEYSTORE            path to the .keystore (REQUIRED)
#   ULARA_ANDROID_KEYSTORE_ALIAS      key alias inside it            (REQUIRED)
#   ULARA_ANDROID_KEYSTORE_PASSWORD   keystore password              (REQUIRED)
#   ULARA_ANDROID_KEYSTORE_KEY_PASSWORD  key password (DEFAULT: = store password)
#
# Keystore generation (once, if you don't have one):
#   mkdir -p ~/.ulara && keytool -genkeypair -v \
#     -keystore ~/.ulara/ulara-release.keystore \
#     -alias ulara -keyalg RSA -keysize 2048 -validity 10000 \
#     -storetype PKCS12 \
#     -dname "CN=Ulara, OU=Mobile, O=Ulara, L=Tripoli, ST=Tripoli, C=LY"
#   (keytool prompts for the passwords — do NOT put them on the command line;
#    they would land in your shell history.)
#
# Testing the build path WITHOUT a release keystore (APK is DEBUG-signed —
# fine for a local emulator, rejected by Play):
#   ALLOW_DEBUG_KEYSTORE=1 scripts/build-android-local.sh
#
# ── r359 A4: EAS is RETIRED ─────────────────────────────────────────────
# This script IS the Android build machine (GitHub Actions runs it on
# ubuntu runners; it also works locally). There is no `eas build --local`
# alternative anymore and no OTA layer: every JS or native change ships
# as a NEW BUILD from this recipe (release-by-new-build story,
# docs/mobile.md §7). Expo CLI stays for prebuild/export only.
# ═══════════════════════════════════════════════════════════════════════
set -euo pipefail

REPO_ROOT="$(cd "$(dirname "$0")/.." && pwd)"
MOBILE_DIR="$REPO_ROOT/apps/mobile"
APK_PATH="$MOBILE_DIR/android/app/build/outputs/apk/release/app-release.apk"

# SDK components required by Expo SDK 58 / RN 0.88 (react-native/gradle
# libs.versions.toml): compileSdk 37 · targetSdk 36 · buildTools 37.0.0.
# Phase Ω discovery: the 2026 repository serves the platform as the
# MINOR-VERSIONED package 'platforms;android-37.0' (api-level 37.0) — the
# plain android-37 package no longer exists in the index. The directory
# lands as platforms/android-37.0; tools that ask for the android-37 name
# are served by a symlink (the CI workflow makes it; locally: ln -s).
SDK_PLATFORM="platforms;android-37.0"
SDK_BUILD_TOOLS="build-tools;37.0.0"
SDK_PLATFORM_DIR="platforms/android-37.0"
SDK_PLATFORM_DIR_ALIAS="platforms/android-37"
SDK_BUILD_TOOLS_DIR="build-tools/37.0.0"

say()  { printf '\n\033[1;36m▸ %s\033[0m\n' "$*"; }
ok()   { printf '  \033[1;32m✔\033[0m %s\n' "$*"; }
warn() { printf '  \033[1;33m!\033[0m %s\n' "$*"; }
die()  { printf '\n\033[1;31m✘ %s\033[0m\n\n' "$*" >&2; exit 1; }

# ── 0a. Node + dependencies ────────────────────────────────────────────
say "Node + dependencies"
command -v node >/dev/null 2>&1 || die "node not found — install Node ≥ 20 (https://nodejs.org)"
NODE_MAJOR="$(node -p 'process.versions.node.split(".")[0]')"
[[ "$NODE_MAJOR" -ge 20 ]] || die "node $NODE_MAJOR found — apps/mobile requires ≥ 20 (package.json engines)"
ok "node $(node --version)"
[[ -d "$MOBILE_DIR/node_modules" ]] || {
  warn "node_modules missing — running npm ci (package-lock.json, ~2 min)…"
  (cd "$MOBILE_DIR" && npm ci --no-audit --no-fund)
}
ok "dependencies installed"

# ── 0a2. API base (r372 guard — the production trap) ───────────────────
# API_BASE (apps/mobile/src/api/client.ts) falls back to
# https://ulara.vercel.app/api/v1 when EXPO_PUBLIC_API_BASE_URL is unset.
# A silent production-pointing APK ships a REAL DEVICE against the live
# platform (r372 item 04: the flow logged into production and showed
# TWO institutions the local db doesn't have). Local builds must bake
# the intended base explicitly — set it, or pass ALLOW_PROD_API=1 to
# own the choice.
if [[ -z "${EXPO_PUBLIC_API_BASE_URL:-}" ]]; then
  if [[ "${ALLOW_PROD_API:-}" == "1" ]]; then
    warn "EXPO_PUBLIC_API_BASE_URL unset — baking PRODUCTION (ALLOW_PROD_API=1)"
  elif [[ "${CI:-}" == "true" ]]; then
    # the android-apk QA/release lanes ship the production-pointing APK
    # DELIBERATELY (the platform's real device audience) — exempt.
    ok "CI lane — baking PRODUCTION api (deliberate, no EXPO_PUBLIC_API_BASE_URL)"
  else
    die "EXPO_PUBLIC_API_BASE_URL unset — the APK would silently point at\n  the PRODUCTION api (r372 item 04). Export it (e.g.\n  http://10.0.2.2:4000/api/v1 for an emulator against a local backend),\n  or set ALLOW_PROD_API=1 to accept production deliberately."
  fi
else
  ok "API base: $EXPO_PUBLIC_API_BASE_URL"
fi

# ── 0b. JDK 17+ ────────────────────────────────────────────────────────
say "JDK (requirement: 17 or newer — Expo SDK 58 / Gradle 9)"
JAVA_BIN="${JAVA_HOME:+$JAVA_HOME/bin/java}"
[[ -x "$JAVA_BIN" ]] || JAVA_BIN="$(command -v java || true)"
if [[ -z "$JAVA_BIN" ]]; then
  cat >&2 <<'EOF'
  java NOT found. Install JDK 17 (Temurin recommended):

    Debian/Ubuntu:  sudo apt install -y openjdk-17-jdk
    Any Linux:      curl -s "https://get.sdkman.io" | bash && sdk install java 17.0.13-tem
    macOS:          brew install --cask temurin@17

  Then export JAVA_HOME (e.g. ~/.sdkman/candidates/java/current) and re-run.
EOF
  die "JDK missing — see the install commands above"
fi
JAVA_RAW="$("$JAVA_BIN" -version 2>&1 | head -1)"
JAVA_VERSION="$(sed -E 's/.*version "([^"]*)".*/\1/' <<<"$JAVA_RAW")"
JAVA_MAJOR="$(cut -d. -f1 <<<"$JAVA_VERSION")"
[[ "$JAVA_MAJOR" == "1" ]] && JAVA_MAJOR="$(cut -d. -f2 <<<"$JAVA_VERSION")"   # old style 1.8.0_x
[[ "$JAVA_MAJOR" =~ ^[0-9]+$ ]] || die "could not parse the java version from '$JAVA_RAW' — is $JAVA_BIN really a JDK?"
[[ "$JAVA_MAJOR" -ge 17 ]] || die "JDK $JAVA_MAJOR found ($JAVA_RAW) — need 17+. Install: apt install openjdk-17-jdk  |  sdk install java 17.0.13-tem  |  brew install --cask temurin@17"
[[ -n "${JAVA_HOME:-}" ]] || {
  export JAVA_HOME="$(cd "$(dirname "$JAVA_BIN")/.." && pwd)"
  warn "JAVA_HOME was unset — exported it as $JAVA_HOME (gradlew prefers it)"
}
ok "$JAVA_RAW (JAVA_HOME=$JAVA_HOME)"

# ── 0c. Android SDK (never auto-downloaded — print, then fail) ─────────
say "Android SDK (ANDROID_HOME)"
ANDROID_HOME_DIR="${ANDROID_HOME:-${ANDROID_SDK_ROOT:-}}"
if [[ -z "$ANDROID_HOME_DIR" || ! -d "$ANDROID_HOME_DIR" ]]; then
  cat >&2 <<EOF
  ANDROID_HOME not set (or missing). What the script needs and how to install it:

    1) Command-line tools (Linux; macOS: commandlinetools-mac-…_latest.zip):
       mkdir -p ~/android-sdk/cmdline-tools
       curl -Lo /tmp/clt.zip https://dl.google.com/android/repository/commandlinetools-linux-11076708_latest.zip
       unzip /tmp/clt.zip -d ~/android-sdk/cmdline-tools
       mv ~/android-sdk/cmdline-tools/cmdline-tools ~/android-sdk/cmdline-tools/latest

    2) Env (add to ~/.bashrc / ~/.zshrc, then open a NEW shell):
       export ANDROID_HOME=\$HOME/android-sdk
       export PATH=\$PATH:\$ANDROID_HOME/cmdline-tools/latest/bin:\$ANDROID_HOME/platform-tools

    3) Components + licenses (this script never runs these for you):
       sdkmanager "platform-tools" "$SDK_PLATFORM" "$SDK_BUILD_TOOLS"
       yes | sdkmanager --licenses

  Detected: ANDROID_HOME='${ANDROID_HOME:-unset}' ANDROID_SDK_ROOT='${ANDROID_SDK_ROOT:-unset}'
  (Newest commandline-tools URL: https://developer.android.com/studio#command-line-tools-only)
EOF
  die "Android SDK missing — follow the 3 steps above, then re-run"
fi
[[ -x "$ANDROID_HOME_DIR/platform-tools/adb" ]] || warn "platform-tools/adb not found — gradle needs it for device installs (sdkmanager \"platform-tools\")"
if [[ ! -d "$ANDROID_HOME_DIR/$SDK_PLATFORM_DIR" && -d "$ANDROID_HOME_DIR/$SDK_PLATFORM_DIR_ALIAS" ]]; then
  # the alias name exists (a pre-minor-version SDK layout) — accept it.
  SDK_PLATFORM_DIR="$SDK_PLATFORM_DIR_ALIAS"
fi
[[ -d "$ANDROID_HOME_DIR/$SDK_PLATFORM_DIR" ]] || die "platforms/android-37(.0) missing under ANDROID_HOME — install it: sdkmanager \"platforms;android-37.0\" (then symlink android-37 → android-37.0 if a tool asks for the old name)"
[[ -d "$ANDROID_HOME_DIR/$SDK_BUILD_TOOLS_DIR" ]] || die "$SDK_BUILD_TOOLS missing under ANDROID_HOME — install it: sdkmanager \"$SDK_BUILD_TOOLS\""
warn "If gradle later fails with 'failed to find target with hash string' or license prompts: yes | sdkmanager --licenses"
ok "ANDROID_HOME=$ANDROID_HOME_DIR ($SDK_PLATFORM + $SDK_BUILD_TOOLS present)"

# ── 0d. Release keystore (env-provided; opt out with ALLOW_DEBUG_KEYSTORE=1) ──
say "Release keystore (ULARA_ANDROID_KEYSTORE, …_ALIAS, …_PASSWORD[, …_KEY_PASSWORD])"
KEYSTORE="${ULARA_ANDROID_KEYSTORE:-}"
ALIAS="${ULARA_ANDROID_KEYSTORE_ALIAS:-}"
STORE_PASS="${ULARA_ANDROID_KEYSTORE_PASSWORD:-}"
KEY_PASS="${ULARA_ANDROID_KEYSTORE_KEY_PASSWORD:-$STORE_PASS}"   # keytool defaults keypass=storepass
if [[ -n "$KEYSTORE" || -n "$ALIAS" || -n "$STORE_PASS" ]]; then
  [[ -n "$KEYSTORE" && -n "$ALIAS" && -n "$STORE_PASS" ]] || die "partial keystore env — set ALL of ULARA_ANDROID_KEYSTORE, ULARA_ANDROID_KEYSTORE_ALIAS, ULARA_ANDROID_KEYSTORE_PASSWORD (…_KEY_PASSWORD optional)"
  [[ -f "$KEYSTORE" ]] || {
    cat >&2 <<EOF
  ULARA_ANDROID_KEYSTORE='$KEYSTORE' — file not found. Generate one (exact command):

    mkdir -p ~/.ulara && keytool -genkeypair -v \\
      -keystore ~/.ulara/ulara-release.keystore \\
      -alias ulara -keyalg RSA -keysize 2048 -validity 10000 \\
      -storetype PKCS12 \\
      -dname "CN=Ulara, OU=Mobile, O=Ulara, L=Tripoli, ST=Tripoli, C=LY"

  (keytool prompts for the passwords — never put them on the command line.)
  Then: export ULARA_ANDROID_KEYSTORE=~/.ulara/ulara-release.keystore \\
              ULARA_ANDROID_KEYSTORE_ALIAS=ulara \\
              ULARA_ANDROID_KEYSTORE_PASSWORD='…'
EOF
    die "keystore file not found — see the keytool command above"
  }
  ok "keystore: $KEYSTORE (alias: $ALIAS)"
elif [[ "${ALLOW_DEBUG_KEYSTORE:-0}" == "1" ]]; then
  warn "ALLOW_DEBUG_KEYSTORE=1 → release APK will be signed with the DEBUG keystore (emulator/local installs only — Play rejects it)"
else
  cat >&1 <<'EOF'
  No ULARA_ANDROID_* credentials in the environment. Generate a keystore (exact command):

    mkdir -p ~/.ulara && keytool -genkeypair -v \
      -keystore ~/.ulara/ulara-release.keystore \
      -alias ulara -keyalg RSA -keysize 2048 -validity 10000 \
      -storetype PKCS12 \
      -dname "CN=Ulara, OU=Mobile, O=Ulara, L=Tripoli, ST=Tripoli, C=LY"

  Then export ULARA_ANDROID_KEYSTORE / _ALIAS / _PASSWORD (and optionally
  _KEY_PASSWORD, default = store password) and re-run.
  Just want to exercise the build path on an emulator? Re-run with:
    ALLOW_DEBUG_KEYSTORE=1 scripts/build-android-local.sh
EOF
  die "release keystore not configured — see the keytool command above"
fi

# ── 1. expo prebuild (clean regen of android/) ──────────────────────────
say "expo prebuild -p android --no-install (regenerates android/ from app.config.ts)"
(cd "$MOBILE_DIR" && npx expo prebuild -p android --no-install)
ok "android/ regenerated"

# r405 fix v2 (capture run 48535307278): the foojay pin lives NOT in the
# template's settings.gradle but in @react-native/gradle-plugin's own
# settings.gradle.kts (pulled via includeBuild) — its repositories are
# Portal-only and the runner cannot resolve from there. The v1 patch to the
# root settings.gradle was verified injected yet useless (run 48535307278
# failed at the SAME step). The supported lever: REMOVE the convention pin
# from the included build — toolchains then resolve on the ambient JDK
# (JAVA_HOME is pinned by the CI job), which is deterministic here.
RN_GP_SETTINGS="$(cd "$MOBILE_DIR" && node --print '
  const { dirname, join } = require("node:path");
  const reactNativeManifest = require.resolve("react-native/package.json");
  const gradlePluginManifest = require.resolve("@react-native/gradle-plugin/package.json", {
    paths: [dirname(reactNativeManifest)],
  });
  join(dirname(gradlePluginManifest), "settings.gradle.kts");
')" || die "Unable to locate the React Native Gradle plugin. Run npm ci in apps/mobile and check the Node error above."
if [ -f "$RN_GP_SETTINGS" ] && grep -q "foojay-resolver-convention" "$RN_GP_SETTINGS"; then
  sed -i.bak 's|plugins { id("org.gradle.toolchains.foojay-resolver-convention").version("1.0.0") }|plugins { /* ulara-r405: the convention pin removed — the runner cannot resolve the Portal artifact; the job pins JAVA_HOME so toolchains resolve locally */ }|' "$RN_GP_SETTINGS"
  rm -f "$RN_GP_SETTINGS.bak"
  ok "RN gradle-plugin: foojay convention pin removed (v2)"
elif [ -f "$RN_GP_SETTINGS" ]; then
  ok "RN gradle-plugin: no foojay pin (already clean)"
else
  warn "RN gradle-plugin settings not found — prebuild layout changed; check manually"
fi

# prebuild rewrites the `android`/`ios` npm scripts to `expo run:*`; restore
# the repo's committed CNG scripts so `git status` stays clean.
(cd "$MOBILE_DIR" && npm pkg set scripts.android="expo start --android" scripts.ios="expo start --ios")
ok "package.json android/ios scripts restored (prebuild side effect reverted)"

# ── 2. key.properties + release signingConfig patch ─────────────────────
say "Release signing (android/key.properties + app/build.gradle patch)"
if [[ -n "$KEYSTORE" ]]; then
  KEYSTORE_ABS="$(cd "$(dirname "$KEYSTORE")" && pwd)/$(basename "$KEYSTORE")"
  # Absolute storeFile path → no ambiguity for `file()` inside app/build.gradle.
  # chmod 600 + gitignore guards: this file carries the store password.
  printf 'storeFile=%s\nkeyAlias=%s\nstorePassword=%s\nkeyPassword=%s\n' \
    "$KEYSTORE_ABS" "$ALIAS" "$STORE_PASS" "$KEY_PASS" \
    > "$MOBILE_DIR/android/key.properties"
  chmod 600 "$MOBILE_DIR/android/key.properties"
  grep -q '^key.properties$' "$MOBILE_DIR/android/.gitignore" 2>/dev/null || \
    printf '\n# ULARA local release signing (build-android-local.sh)\nkey.properties\n' >> "$MOBILE_DIR/android/.gitignore"
  ok "android/key.properties written (gitignored, chmod 600)"
else
  ok "no credentials — leaving the template's debug-keystore signing in place"
fi

GRADLE_FILE="$MOBILE_DIR/android/app/build.gradle"
GRADLE_FILE="$GRADLE_FILE" node <<'PATCHER'
// Patches the SDK-58 prebuild template so `release` uses key.properties when
// present (else falls back to the template's debug signing). Exact-string
// anchors + drift checks: if Expo changes the template, this FAILS LOUD
// instead of silently building an unsigned/debug-signed "release".
const fs = require("fs");
const file = process.env.GRADLE_FILE;
let s = fs.readFileSync(file, "utf8");
if (s.includes("ULARA local release signing")) {
  console.log("  ✔ app/build.gradle already patched (idempotent)");
  process.exit(0);
}
const PREAMBLE = [
  "// ── ULARA local release signing (scripts/build-android-local.sh) ──",
  "// Reads android/key.properties (written from ULARA_ANDROID_* env vars).",
  "def keystoreProperties = new Properties()",
  'def keystorePropertiesFile = rootProject.file("key.properties")',
  "if (keystorePropertiesFile.exists()) {",
  "    keystoreProperties.load(new FileInputStream(keystorePropertiesFile))",
  "}",
  "",
].join("\n");
const RELEASE_CFG = [
  "        // ULARA local release signing (key.properties present → sign; else debug fallback)",
  "        if (keystorePropertiesFile.exists()) {",
  "            release {",
  '                storeFile file(keystoreProperties["storeFile"])',
  '                keyAlias keystoreProperties["keyAlias"]',
  '                storePassword keystoreProperties["storePassword"]',
  '                keyPassword keystoreProperties["keyPassword"]',
  "            }",
  "        }",
].join("\n");
const FROM = [
  "        release {",
  "            // Caution! In production, you need to generate your own keystore file.",
  "            // see https://reactnative.dev/docs/signed-apk-android.",
  "            signingConfig signingConfigs.debug",
].join("\n");
const TO = [
  "        release {",
  "            // Caution! In production, you need to generate your own keystore file.",
  "            // see https://reactnative.dev/docs/signed-apk-android.",
  "            signingConfig keystorePropertiesFile.exists() ? signingConfigs.release : signingConfigs.debug",
].join("\n");
if (!/^android \{$/m.test(s)) { console.error("  ✘ template drift: top-level `android {` not found"); process.exit(1); }
if (!/^    signingConfigs \{$/m.test(s)) { console.error("  ✘ template drift: `signingConfigs {` not found"); process.exit(1); }
if (!s.includes(FROM)) { console.error("  ✘ template drift: release signingConfig anchor not found — inspect android/app/build.gradle and update scripts/build-android-local.sh"); process.exit(1); }
s = s.replace(/^android \{$/m, PREAMBLE + "android {");
s = s.replace(/^    signingConfigs \{$/m, "    signingConfigs {\n" + RELEASE_CFG);
s = s.replace(FROM, TO);
fs.writeFileSync(file, s);
console.log("  ✔ app/build.gradle patched: release signs via key.properties when present");
PATCHER
ok "release signing wired"

# local.properties pins the SDK dir for the gradle daemon (gitignored).
printf 'sdk.dir=%s\n' "$(printf '%s' "$ANDROID_HOME_DIR" | sed 's/\\/\\\\/g')" \
  > "$MOBILE_DIR/android/local.properties"
ok "android/local.properties → sdk.dir=$ANDROID_HOME_DIR"

# ── 3. gradle assembleRelease ───────────────────────────────────────────
say "gradlew assembleRelease (first run: downloads gradle 9.4.1 + deps — several minutes)"
(cd "$MOBILE_DIR/android" && (./gradlew assembleRelease --stacktrace "$@" || (echo "Retrying assembleRelease once after transient error..." && ./gradlew assembleRelease --stacktrace "$@")))
ok "assembleRelease finished"

# ── 4. The artifact ─────────────────────────────────────────────────────
say "APK"
[[ -f "$APK_PATH" ]] || die "assembleRelease reported success but $APK_PATH is missing — check android/app/build/outputs/apk/release/"
APK_SIZE="$(du -h "$APK_PATH" | cut -f1)"
printf '  \033[1;32m✔\033[0m %s (%s)\n' "$APK_PATH" "$APK_SIZE"
echo ""
echo "  Install on a connected device:   adb install -r \"$APK_PATH\""
if [[ -z "$KEYSTORE" ]]; then
  echo "  ⚠ DEBUG-signed (ALLOW_DEBUG_KEYSTORE) — do NOT upload to Play."
else
  echo "  Release-signed with: $KEYSTORE (alias $ALIAS)"
  echo "  Play upload wants an AAB instead: cd apps/mobile/android && ./gradlew bundleRelease"
  echo "  → android/app/build/outputs/bundle/release/app-release.aab"
fi
echo ""
echo "  Update story (r359): release-by-new-build — every change ships as a"
echo "  new APK from this recipe; no OTA layer (docs/mobile.md §7)."
