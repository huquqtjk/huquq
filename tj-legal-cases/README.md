# TJ LEGAL CASES

**Амалияи парвандаҳои ҳуқуқӣ дар Ҷумҳурии Тоҷикистон** — барномаи таълимии бе интернет барои донишҷӯёни ҳуқуқшиносӣ.
Муаллиф: **Лакимов Абдураҳмон**. Қонунгузорӣ ба ҳолати 08.12.2026.

21 парвандаи таълимӣ (ҷиноятӣ, гражданӣ, маъмурӣ, иқтисодӣ), 212 ҳуҷҷати мурофиавӣ, 109 далел (59 бо тасвир), симуляторҳои тафтиш ва суд, тартиб додани ҳуҷҷат, тестҳо ва имтиҳон. Интерфейс: тоҷикӣ ва русӣ.

> Ҳамаи парвандаҳо, номҳо ва ҳуҷҷатҳо тахайюлӣ ва таълимӣ мебошанд; ҳуҷҷатҳо шаклҳои расмӣ нестанд.

## Боргирӣ

| Android | iPhone / iPad |
|---|---|
| ![QR Android](qr/qr_android.png) | ![QR iPhone](qr/qr_iphone.png) |
| [TJ-Legal-Cases.apk](https://github.com/huquqtjk/huquq/releases/download/tj-legal-cases/TJ-Legal-Cases.apk) | [Барномаи веб](https://huquqtjk.github.io/huquq/tj-legal-cases/) → Safari → «На экран „Домой“» |

Саҳифаи боргирӣ барои ҳамаи платформаҳо: https://huquqtjk.github.io/huquq/tj-legal-cases/download.html
Варақаи чопӣ бо QR: [`qr/TJ_Legal_Cases_QR_poster_A5.pdf`](qr/TJ_Legal_Cases_QR_poster_A5.pdf)

## Сохтор

| Папка | Мазмун |
|---|---|
| `web/` | Барнома (HTML/CSS/JS, PWA, бе интернет) + PDF-и китоб. Ба GitHub Pages мебарояд (`.github/workflows/build.yml`). |
| `android/` | Лоиҳаи Android (Kotlin, WebView). Ҳангоми сохтан `web/` ба `assets/www` нусхабардорӣ мешавад. |
| `ios/` | Лоиҳаи iOS (SwiftUI, WKWebView, XcodeGen). |
| `qr/` | QR-кодҳо ва варақаи чопӣ. |

## Сохтан

- **APK:** ҳар push ба `tj-legal-cases/**` → `.github/workflows/tj-legal-cases.yml` APK месозад ва дар Releases (tag `tj-legal-cases`) нашр мекунад. Агар Secrets `HUQUQ_KEYSTORE` ва `HUQUQ_PASSWORD` бошанд, APK бо онҳо имзо мешавад.
- **iOS:** Actions → TJ LEGAL CASES → Run workflow → `ios: true` (`.ipa`-и бе имзо), ё дар Mac: `cd tj-legal-cases/ios && xcodegen generate`.
