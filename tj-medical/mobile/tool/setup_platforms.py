#!/usr/bin/env python3
"""Generate and configure the native projects for TJ MEDICAL (Android, iOS, Windows, macOS).

Run once in the mobile/ folder:   python3 tool/setup_platforms.py
It runs `flutter create` (keeps lib/ untouched) and then applies the settings the plugins need:
  * Android: INTERNET, biometrics, camera, notifications permissions; FlutterFragmentActivity
    (required by local_auth); notification receivers; cleartext HTTP only in debug builds;
    core library desugaring (required by flutter_local_notifications).
  * iOS / macOS: Face ID and camera usage texts; macOS network-client and camera entitlements.
The script is idempotent: running it again changes nothing.
"""
import re
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
ORG = "tj.tjmedical"


def patch(path: Path, fn):
    if not path.exists():
        print(f"  skip (missing) {path.relative_to(ROOT)}")
        return
    old = path.read_text(encoding="utf-8")
    new = fn(old)
    if new != old:
        path.write_text(new, encoding="utf-8")
        print(f"  patched {path.relative_to(ROOT)}")


def android_manifest(s: str) -> str:
    perms = ["android.permission.INTERNET", "android.permission.USE_BIOMETRIC", "android.permission.CAMERA",
             "android.permission.POST_NOTIFICATIONS", "android.permission.RECEIVE_BOOT_COMPLETED",
             "android.permission.VIBRATE"]
    add = "".join(f'    <uses-permission android:name="{p}"/>\n' for p in perms if p not in s)
    if add:
        s = re.sub(r"(<manifest[^>]*>\n)", lambda m: m.group(1) + add, s, count=1)
    if "ScheduledNotificationReceiver" not in s:
        receivers = (
            '        <receiver android:exported="false" android:name="com.dexterous.flutterlocalnotifications.ScheduledNotificationReceiver" />\n'
            '        <receiver android:exported="false" android:name="com.dexterous.flutterlocalnotifications.ScheduledNotificationBootReceiver">\n'
            '            <intent-filter>\n'
            '                <action android:name="android.intent.action.BOOT_COMPLETED"/>\n'
            '                <action android:name="android.intent.action.MY_PACKAGE_REPLACED"/>\n'
            '            </intent-filter>\n'
            '        </receiver>\n')
        s = s.replace("    </application>", receivers + "    </application>", 1)
    s = s.replace('android:label="tj_medical"', 'android:label="TJ MEDICAL"')
    return s


def android_debug_manifest(s: str) -> str:
    if "usesCleartextTraffic" in s:
        return s
    if "<application" in s:
        return s.replace("<application", '<application android:usesCleartextTraffic="true"', 1)
    return s.replace("</manifest>", '    <application android:usesCleartextTraffic="true"/>\n</manifest>', 1)


def main_activity(s: str) -> str:
    s = s.replace("import io.flutter.embedding.android.FlutterActivity", "import io.flutter.embedding.android.FlutterFragmentActivity")
    return re.sub(r":\s*FlutterActivity\(\)", ": FlutterFragmentActivity()", s)


def gradle_kts(s: str) -> str:
    if "isCoreLibraryDesugaringEnabled" not in s:
        s = re.sub(r"compileOptions\s*\{", "compileOptions {\n        isCoreLibraryDesugaringEnabled = true", s, count=1)
    if "desugar_jdk_libs" not in s:
        s += '\ndependencies {\n    coreLibraryDesugaring("com.android.tools:desugar_jdk_libs:2.1.4")\n}\n'
    return s


def gradle_groovy(s: str) -> str:
    if "coreLibraryDesugaringEnabled" not in s:
        s = re.sub(r"compileOptions\s*\{", "compileOptions {\n        coreLibraryDesugaringEnabled true", s, count=1)
    if "desugar_jdk_libs" not in s:
        s += "\ndependencies {\n    coreLibraryDesugaring 'com.android.tools:desugar_jdk_libs:2.1.4'\n}\n"
    return s


def plist(s: str, entries: dict) -> str:
    for key, text in entries.items():
        if f"<key>{key}</key>" not in s:
            s = s.replace("<dict>", f"<dict>\n\t<key>{key}</key>\n\t<string>{text}</string>", 1)
    return s


def entitlements(s: str) -> str:
    for key in ("com.apple.security.network.client", "com.apple.security.device.camera"):
        if f"<key>{key}</key>" not in s:
            s = s.replace("<dict>", f"<dict>\n\t<key>{key}</key>\n\t<true/>", 1)
    return s


def main():
    if "--no-create" not in sys.argv:
        subprocess.run(["flutter", "create", "--org", ORG, "--project-name", "tj_medical",
                        "--platforms=android,ios,windows,macos", "."], cwd=ROOT, check=True)
    default_test = ROOT / "test/widget_test.dart"   # flutter create's counter-app test does not apply here
    if default_test.exists() and "MyApp" in default_test.read_text(encoding="utf-8"):
        default_test.unlink()
        print("  removed default test/widget_test.dart")
    print("Configuring native projects…")
    patch(ROOT / "android/app/src/main/AndroidManifest.xml", android_manifest)
    patch(ROOT / "android/app/src/debug/AndroidManifest.xml", android_debug_manifest)
    for kt in (ROOT / "android/app/src/main").rglob("MainActivity.kt"):
        patch(kt, main_activity)
    patch(ROOT / "android/app/build.gradle.kts", gradle_kts)
    patch(ROOT / "android/app/build.gradle", gradle_groovy)
    usage = {"NSFaceIDUsageDescription": "TJ MEDICAL uses Face ID to unlock your medical card on this device.",
             "NSCameraUsageDescription": "TJ MEDICAL uses the camera to scan patient QR codes."}
    patch(ROOT / "ios/Runner/Info.plist", lambda s: plist(s, usage))
    patch(ROOT / "macos/Runner/Info.plist", lambda s: plist(s, usage))
    patch(ROOT / "macos/Runner/DebugProfile.entitlements", entitlements)
    patch(ROOT / "macos/Runner/Release.entitlements", entitlements)
    print("Done. Next: flutter pub get && dart run flutter_launcher_icons")


if __name__ == "__main__":
    main()
