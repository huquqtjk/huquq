# MY GPA барои iPhone

Се роҳ ҳаст. Барои аксари донишҷӯён роҳи якум кифоя аст.

## 1. Версияи веб, бе App Store

https://huquqtjk.github.io/huquq/my-gpa/download.html -ро дар Safari кушоед ва «На экран „Домой“»-ро интихоб кунед. Баъди кушодани якум аз экрани асосӣ барнома бе интернет кор мекунад. Face ID ва ёдовариҳои телефон дар ин версия нестанд, база рамзгузорӣ намешавад.

## 2. Насб аз Mac ба iPhone-и худатон

Лозим аст: Mac, Xcode 16 ё навтар, Flutter 3.35.7, CocoaPods, Apple ID (ройгон).

```bash
git clone https://github.com/huquqtjk/huquq
cd huquq/my-gpa
flutter pub get
cd ios && pod install && cd ..
open ios/Runner.xcworkspace
```

Дар Xcode:

1. **Runner → Signing & Capabilities**: *Automatically manage signing*-ро фаъол кунед ва дар **Team** Apple ID-и худро интихоб намоед.
2. Агар Xcode гӯяд, ки идентификатор банд аст, **Bundle Identifier** (`tj.huquq.mygpa`)-ро иваз кунед, масалан `tj.nomishumo.mygpa`.
3. iPhone-ро бо сим пайваст кунед, дар телефон **Developer Mode**-ро фаъол созед (Настройки → Конфиденциальность и безопасность).
4. iPhone-ро дар болои равзана интихоб карда, **Run** (▶)-ро пахш кунед.
5. Дар телефон: Настройки → Основные → VPN и управление устройством → ба таҳиягар эътимод кунед.

Бо Apple ID-и ройгон барнома 7 рӯз кор мекунад, баъд онро аз Xcode аз нав насб кардан лозим аст. Маълумот нигоҳ дошта мешавад, агар барномаро нест накунед.

## 3. IPA, TestFlight ва App Store

Узвияти [Apple Developer Program](https://developer.apple.com/programs/) лозим аст (пулакӣ, солона).

```bash
flutter build ipa --release
```

IPA дар `build/ios/ipa/` пайдо мешавад. Онро бо **Transporter** ё аз Xcode (**Product → Archive → Distribute App**) ба App Store Connect фиристед, баъд дар TestFlight ба корбарон дастрас кунед.

App Store Connect дар бораи рамзгузорӣ мепурсад: барнома танҳо алгоритмҳои стандартиро (AES, PBKDF2, Argon2) барои ҳифзи маълумоти худи корбар истифода мебарад.

## Дар бораи `MyGPA-unsigned.ipa`

Ин файл дар Releases нишон медиҳад, ки лоиҳаи iOS сохта мешавад. Он имзо надорад, бинобар ин iPhone онро мустақиман насб намекунад.
