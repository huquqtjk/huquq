#!/usr/bin/env bash
# Tests on a running emulator: first the integration test, then the finished
# release APK, started in airplane mode exactly as a student would start it.
set -euo pipefail
OUT=emulator-out
mkdir -p "$OUT"

flutter test integration_test/device_test.dart -d emulator-5554 2>&1 | tee "$OUT/integration.log"

adb uninstall tj.huquq.mygpa || true
adb shell cmd connectivity airplane-mode enable
adb install apk/MyGPA.apk
adb logcat -c
adb shell am start -W -n tj.huquq.mygpa/.MainActivity
sleep 12
adb exec-out screencap -p > "$OUT/release_first_start.png"

# Creates an account with the keyboard, closes the app and opens it again.
adb shell input tap 540 1542 && sleep 2
adb shell input text student && adb shell input keyevent 66 && sleep 1
adb shell input text secret1 && adb shell input keyevent 66 && sleep 1
adb shell input text secret1 && adb shell input keyevent 66 && sleep 8
adb exec-out screencap -p > "$OUT/release_home.png"
adb shell am force-stop tj.huquq.mygpa
adb shell am start -W -n tj.huquq.mygpa/.MainActivity
sleep 6
adb exec-out screencap -p > "$OUT/release_second_start.png"
adb logcat -d > "$OUT/logcat.txt"
adb shell pidof tj.huquq.mygpa
if grep -E "FATAL EXCEPTION|E/flutter" "$OUT/logcat.txt"; then
  echo "The release build reported an error"
  exit 1
fi
