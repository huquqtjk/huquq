# TJ MEDICAL — барномаи мобилӣ ва компютерӣ (Flutter)

Як коди ягона барои **iOS, Android, Windows, macOS**: барномаи шаҳрванд ва барномаи духтур.

```bash
cd mobile
python3 tool/setup_platforms.py          # як маротиба: лоиҳаҳои ватанӣ + иҷозатҳо
flutter pub get
dart run flutter_launcher_icons          # нишонаҳо аз assets/brand/app_icon_1024.png
flutter test
flutter run --dart-define=API_BASE=http://10.0.2.2:8080     # эмулятори Android → компютери шумо
```

Сохтани версияҳо — `docs/10-build-apps.md`. Имконот: воридшавӣ бо SMS (2FA), кушодан бо биометрия,
корти тиббӣ, корти фаврӣ ва QR, идораи дастрасии духтурон, журнали дастрасӣ, ёдраскуниҳои маҳаллӣ,
навбат ба духтур, кор бе интернет (Hive + AES-256, калид дар Keychain/Keystore), ҳамоҳангсозӣ,
барномаи духтур (ҷустуҷӯ, скани QR, дастрасии фавқулода, сабти муроҷиат бо имзо).
