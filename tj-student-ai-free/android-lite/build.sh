#!/bin/bash
# APK бо Android SDK, бе Gradle. $1 = файли натиҷа, $2 = debug (ихтиёрӣ, танҳо барои санҷиш)
# KS, KSPASS, KSALIAS — калиди имзо; VCODE — рақами версия
set -euo pipefail; OUT=$(realpath -m "$1"); MODE=${2:-}; cd "$(dirname "$0")"
BT=$(ls -d "$ANDROID_HOME"/build-tools/* | sort -V | tail -1); JAR=$(ls -d "$ANDROID_HOME"/platforms/android-3[4-9]*/android.jar | sort -V | head -1)
rm -rf out; mkdir -p out/{classes,assets/www,dex}; cp -r ../site/. out/assets/www/; rm -rf out/assets/www/{splash,qr,sw.js,download.html,.nojekyll}
"$BT/aapt2" compile --dir res -o out/res.zip
"$BT/aapt2" link -o out/base.apk -I "$JAR" --manifest AndroidManifest.xml --java out/gen -A out/assets --auto-add-overlay --version-code "${VCODE:-1}" --version-name "1.0.${VCODE:-0}" --replace-version ${MODE:+--debug-mode} out/res.zip
javac -nowarn -source 8 -target 8 -classpath "$JAR" -d out/classes $(find src out/gen -name '*.java')
"$BT/d8" --release --min-api 24 --lib "$JAR" --output out/dex $(find out/classes -name '*.class')
(cd out/dex && zip -q ../base.apk classes.dex); "$BT/zipalign" -f -p 4 out/base.apk out/aligned.apk
"$BT/apksigner" sign --ks "$KS" --ks-key-alias "$KSALIAS" --ks-pass env:KSPASS --key-pass env:KSPASS --out "$OUT" out/aligned.apk
"$BT/apksigner" verify --print-certs "$OUT" | grep -v '^WARNING'; ls -l "$OUT"
