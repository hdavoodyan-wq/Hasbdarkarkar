#!/usr/bin/env bash
# Manually dispatched workflow only. Never publish or expose signing material.
set -euo pipefail
app="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$app"
sdk="${ANDROID_HOME:-${ANDROID_SDK_ROOT:-}}"
tools="$sdk/build-tools/36.0.0"
out="$app/android-output"
gradle() { (cd "$app/android" && bash ./gradlew --no-daemon --console=plain "$@"); }
fingerprint() {
  local normalized
  normalized="$(printf '%s' "${KARBAN_SIGNING_CERT_SHA256:-}" | tr -d ':' | tr '[:upper:]' '[:lower:]')"
  [[ "$normalized" =~ ^[0-9a-f]{64}$ ]] || { echo "Approved signing certificate fingerprint missing/invalid"; return 1; }
  printf '%s' "$normalized"
}
verify_apk() {
  local apk="$1" id="$2" require_release="$3" cert actual
  "$tools/zipalign" -c -P 16 4 "$apk"
  python3 scripts/check-native-alignment.py "$apk"
  "$tools/apksigner" verify --verbose --print-certs "$apk"
  "$tools/aapt" dump badging "$apk" > "$apk.badging"
  grep -Fq "package: name='$id'" "$apk.badging"
  grep -Fq "targetSdkVersion:'36'" "$apk.badging"
  if [[ "$require_release" == yes ]]; then
    ! grep -Fq 'application-debuggable' "$apk.badging"
    cert="$(fingerprint)"
    actual="$("$tools/apksigner" verify --print-certs "$apk" | awk -F': ' '/Signer #1 certificate SHA-256 digest:/ {print tolower($2)}')"
    [[ "$actual" == "$cert" ]] || { echo "APK signing certificate mismatch"; return 1; }
    [[ "$("$tools/apksigner" verify --print-certs "$apk" | grep -c 'certificate SHA-256 digest:')" == 1 ]]
  fi
  rm "$apk.badging"
}
manifest() {
  local target="$1"
  cp dist-android/build-info.json "$target/build-info.json"
  git rev-parse HEAD > "$target/source-revision.txt"
  (cd "$target" && sha256sum ./*.apk > SHA256SUMS.txt)
}
case "${1:-}" in
  check-fingerprint) fingerprint >/dev/null ;;
  prepare)
    [[ -n "$sdk" ]] || { echo "Android SDK unavailable"; exit 1; }
    # Official checksum for the exact existing Gradle wrapper version.
    printf '%s  %s\n' '7d3a4ac4de1c32b59bc6a4eb8ecb8e612ccd0cf1ae1e99f66902da64df296172' 'android/gradle/wrapper/gradle-wrapper.jar' | sha256sum -c -
    command -v sdkmanager >/dev/null
    sdkmanager "platforms;android-36" "build-tools;36.0.0"
    npm ci --ignore-scripts --no-audit --no-fund
    npm run android:sync:release
    test -s dist-android/karban.js
    node --check dist-android/karban.js
    node -e 'const j=JSON.parse(require("fs").readFileSync("dist-android/build-info.json","utf8"));if(!j.hardened||!j.moduleSha256)process.exit(1)'
    ;;
  qa)
    mkdir -p "$out/qa"
    gradle :app:assembleDebug
    cp android/app/build/outputs/apk/debug/app-debug.apk "$out/qa/karban-qa.apk"
    verify_apk "$out/qa/karban-qa.apk" ir.hesabyar.worker.qa no
    manifest "$out/qa"
    ;;
  unsigned)
    fingerprint >/dev/null
    gradle :app:assembleRelease
    test -s android/app/build/outputs/apk/release/app-release-unsigned.apk
    ;;
  sign)
    fingerprint >/dev/null
    : "${KARBAN_KEYSTORE_BASE64:?Missing protected keystore secret}"
    : "${KARBAN_STORE_PASSWORD:?Missing protected store password}"
    : "${KARBAN_KEY_ALIAS:?Missing protected key alias}"
    : "${KARBAN_KEY_PASSWORD:?Missing protected key password}"
    umask 077
    tmp="$(mktemp -d "${RUNNER_TEMP:-/tmp}/karban-sign.XXXXXXXX")"
    trap 'rm -rf -- "$tmp"' EXIT
    printf '%s' "$KARBAN_KEYSTORE_BASE64" | base64 --decode > "$tmp/signing.jks"
    unset KARBAN_KEYSTORE_BASE64
    mkdir -p "$out/release"
    "$tools/zipalign" -P 16 -f 4 android/app/build/outputs/apk/release/app-release-unsigned.apk "$tmp/aligned.apk"
    "$tools/apksigner" sign --ks "$tmp/signing.jks" --ks-key-alias "$KARBAN_KEY_ALIAS" \
      --ks-pass env:KARBAN_STORE_PASSWORD --key-pass env:KARBAN_KEY_PASSWORD \
      --out "$tmp/verified.apk" "$tmp/aligned.apk"
    unset KARBAN_STORE_PASSWORD KARBAN_KEY_PASSWORD KARBAN_KEY_ALIAS
    verify_apk "$tmp/verified.apk" ir.hesabyar.worker yes
    cp "$tmp/verified.apk" "$out/release/karban-release.apk"
    manifest "$out/release"
    ;;
  *) echo "Use prepare | qa | check-fingerprint | unsigned | sign"; exit 2 ;;
esac
