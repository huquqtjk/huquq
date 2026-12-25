# Омӯзгори Доно

Мактаби рақамии тоҷикӣ барои синфҳои 1–11: 1010 мавзӯъ, муаллими виртуалӣ, тахта, тестҳо, бозиҳо ва вазифаи хонагӣ.

- Насб барои ҳамаи дастгоҳҳо: https://huquqtjk.github.io/huquq/omuzgori-dono/download.html
- Веб: https://huquqtjk.github.io/huquq/omuzgori-dono/
- Android (APK): https://github.com/huquqtjk/huquq/releases/download/omuzgori-dono/Omuzgori-Dono.apk
- QR-код: [`qr/`](qr/)

## Папкаҳо

| Папка | Мазмун |
|---|---|
| `web/` | Версияи тайёр (PWA). GitHub Pages ва APK аз ҳамин файлҳо сохта мешаванд |
| `android/` | Барномаи Android бо шинохти овози телефон |
| `source/` | Манбаи TypeScript, матни дарсҳо (`source/content/`) ва асбобҳо |

## Аз нав сохтан

```sh
cd omuzgori-dono/source && npm ci && cp -r ../web public
sh build.sh && node tools/site.mjs ../web
```

## Маҳдудиятҳо

- Матни дарсҳо шарҳи кӯтоҳ аст, на нусхаи китоби дарсӣ. Пеш аз истифода дар мактаб муаллими фан бояд онро санҷад.
- Дар ин версия зеҳни сунъӣ нест: муаллим аз дарсҳои дохили барнома ҷавоб медиҳад ва мисолҳои математикиро ҳал мекунад.
- На ҳамаи дарсҳо овоз доранд.

## Овоз

Овози асосӣ: Brian, elevenlabs.io (нақшаи ройгон: танҳо истифодаи ғайритиҷоратӣ, бо зикри манбаъ). Дарсҳои «Ҳуҷайра», «Алгоритм» ва «Ҳосила»: facebook/mms-tts-tgk, CC BY-NC 4.0 (ғайритиҷоратӣ).
