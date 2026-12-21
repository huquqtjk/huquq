#!/usr/bin/env bash
# Tests on a running emulator: first the integration test, then the finished
# release APK, started in airplane mode exactly as a student would start it.
set -euo pipefail
OUT=emulator-out
mkdir -p "$OUT"

flutter test integration_test/device_test.dart -d emulator-5554 2>&1 | tee "$OUT/integration.log"

adb uninstall tj.huquq.my_gpa || true
adb shell cmd connectivity airplane-mode enable
adb install apk/MyGPA.apk
adb logcat -c
adb shell am start -W -n tj.huquq.my_gpa/.MainActivity
sleep 12
adb exec-out screencap -p > "$OUT/release_first_start.png"
adb logcat -d > "$OUT/logcat.txt"
adb shell pidof tj.huquq.my_gpa
if grep -E "FATAL EXCEPTION|E/flutter" "$OUT/logcat.txt"; then
  echo "The release build reported an error"
  exit 1
fi
