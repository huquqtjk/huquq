#!/bin/bash
# Аввал APK-и нашршаванда насб ва кушода мешавад, баъд ҳамон код бо режими санҷишӣ
set -e; mkdir -p emulator-out; PK=tj.studentai.free
adb install -r TJ-Student-AI-Free.apk; adb logcat -c; adb shell am start -W -n $PK/.MainActivity; sleep 12; adb exec-out screencap -p > emulator-out/0-release.png
adb shell pidof $PK || { adb logcat -d -b crash; exit 1; }
adb uninstall $PK; adb install -r test.apk; node tests/emulator.mjs
