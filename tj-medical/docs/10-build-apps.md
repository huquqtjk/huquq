# 10. Сохтани APK, iOS App, Windows ва macOS

Як коди Flutter (`mobile/`) барои ҳама платформаҳо. Талабот: Flutter 3.22+ (`flutter doctor`).

## Омодагӣ (як маротиба)
```bash
cd mobile
python3 tool/setup_platforms.py     # flutter create + иҷозатҳо (камера, биометрия, огоҳинома, интернет)
flutter pub get
dart run flutter_launcher_icons     # нишонаҳо аз логотипи TJ MEDICAL
flutter test
```
Суроғаи сервер ҳангоми сохтан дода мешавад: `--dart-define=API_BASE=https://tjmedical.example.tj` (ҳамеша HTTPS дар истеҳсол).

## Android (APK ва AAB)
1. Калиди имзо: `keytool -genkey -v -keystore ~/tjm-release.jks -keyalg RSA -keysize 2048 -validity 10000 -alias tjm`
2. `android/key.properties`:
   ```
   storePassword=...
   keyPassword=...
   keyAlias=tjm
   storeFile=/home/you/tjm-release.jks
   ```
   ва дар `android/app/build.gradle.kts` `signingConfigs.release`-ро аз ин файл хонед (дастури расмии Flutter: «Build and release an Android app»).
3. Сохтан:
   ```bash
   flutter build apk --release --dart-define=API_BASE=https://tjmedical.example.tj
   # → build/app/outputs/flutter-apk/app-release.apk
   flutter build appbundle --release --dart-define=API_BASE=https://tjmedical.example.tj
   # → build/app/outputs/bundle/release/app-release.aab  (барои Google Play)
   ```
4. Калиди `.jks` ва паролҳоро дар ҷои бехатар нигоҳ доред — бе онҳо навсозии барнома ғайриимкон аст.

## iOS (iPhone, iPad)
Талабот: Mac бо Xcode 15+, ҳисоби Apple Developer.
1. `open ios/Runner.xcworkspace` → Runner → Signing & Capabilities → Team; Bundle ID `tj.tjmedical.tjMedical`.
2. Info.plist аллакай `NSFaceIDUsageDescription` ва `NSCameraUsageDescription` дорад (скрипт илова кард).
3. Сохтан:
   ```bash
   flutter build ipa --release --dart-define=API_BASE=https://tjmedical.example.tj
   # → build/ios/ipa/*.ipa → Transporter ё Xcode Organizer → TestFlight → App Store
   ```

## Windows
Талабот: Windows 10/11, Visual Studio 2022 бо «Desktop development with C++».
```powershell
flutter build windows --release --dart-define=API_BASE=https://tjmedical.example.tj
# → build\windows\x64\runner\Release\  (tj_medical.exe + DLL-ҳо)
```
Насбкунанда: MSIX (`dart run msix:create` бо пакети `msix`) ё Inno Setup; барои эътимод бо сертификати code signing имзо кунед. Windows Hello барои кушодан кор мекунад (local_auth). Скани QR бо камера дар Windows нест — рамз дастӣ ворид мешавад.

## macOS
Талабот: Mac бо Xcode.
```bash
flutter build macos --release --dart-define=API_BASE=https://tjmedical.example.tj
# → build/macos/Build/Products/Release/tj_medical.app
```
Барои паҳн кардан: Developer ID имзо + notarization (`xcrun notarytool submit ... --wait`, `xcrun stapler staple`). Entitlements: network.client ва camera (скрипт илова кард); барои flutter_secure_storage дар Xcode «Keychain Sharing»-ро фаъол кунед.

## Версияи веб ҳамчун барнома (PWA)
Сомонаи Next.js PWA аст: дар Chrome/Edge «Насб кардан» → барнома дар Windows, macOS, Android; дар iPhone Safari → «Ба экрани асосӣ илова кардан». Ин роҳи зудтарин барои панелҳои маъмурӣ дар компютерҳост.

## Санҷиш пеш аз нашр
- [ ] `flutter test`, `flutter analyze` бе хато
- [ ] Воридшавӣ + SMS, биометрия, офлайн (режими ҳавопаймо), ҳамоҳангсозӣ, QR, ёдраскуниҳо дар дастгоҳи воқеӣ
- [ ] API_BASE — HTTPS, на суроғаи санҷишӣ
- [ ] Версия дар `pubspec.yaml` (`version: 1.0.0+N`) зиёд шуд
