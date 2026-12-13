# Версияи мустақил (бе сервер) — PWA ва APK

Ҳамон экранҳои `frontend/src` бе сервер: сайт дар GitHub Pages, барномаи Android (WebView) ва PWA барои iPhone/компютер.
Бе интернет кор мекунад.

| Чӣ | Куҷо |
|---|---|
| Саҳифаи насб (як QR барои ҳамаи дастгоҳҳо) | https://huquqtjk.github.io/huquq/tj-law-university/download.html |
| Барнома (iPhone, компютер, Android дар браузер) | https://huquqtjk.github.io/huquq/tj-law-university/ |
| APK барои Android | https://github.com/huquqtjk/huquq/releases/download/tj-law-university/TJ-LAW.apk |
| QR-и чопӣ | `../qr/TJ_LAW_QR_all_devices.png`, `../qr/TJ_LAW_QR_poster_A5.pdf` |

## Чӣ тавр кор мекунад

- `build_data.py` маълумотро аз ҳамон манбаъҳое мегирад, ки `seed_initial_data` истифода мебарад (ҷадвали расмӣ, факултет,
  11 кафедра, феҳристи 17 санад, дарсҳои забон, масъалаҳо, симулятор, шаблонҳо, касбҳо) → `build/data.json`.
- `src/server.ts` — сервери дохилӣ: ҳамон суроғаҳои `/api/v1/...` ва ҳамон шакли ҷавобҳо, ки Django медиҳад
  (санҷиши ҳал, тести забон, симулятор, ҳуҷҷатҳо → DOCX). Калидҳои ҷавоб то супоридан нишон дода намешаванд.
- `src/next-navigation.ts`, `src/next-link.tsx` — масирҳо дар қисми `#` (сайт дар зерпапка ва APK).
- Дар код `STANDALONE` (`NEXT_PUBLIC_STANDALONE=1`) танҳо матнҳои огоҳӣ ва чопи PDF-ро иваз мекунад.

## Маҳдудиятҳо (бо нияти)

- Профил, пешрафт, ҳалли масъалаҳо ва ҳуҷҷатҳо **танҳо дар ҳамин дастгоҳ** (localStorage) нигоҳ дошта мешаванд.
- Имтиҳонҳои расмӣ, китобҳо, аудио, матни қонунҳо, панели идоракунӣ ва 2FA — танҳо дар версияи серверӣ.
- TJ LAW AI ҳамон қоидаро риоя мекунад: бе манбаъҳои тасдиқшуда (матни моддаҳо, луғат, мавзӯъҳо) ҷавоби тахминӣ намедиҳад.
- PDF-и ҳуҷҷат тавассути «Чоп / Сабт ҳамчун PDF» сохта мешавад.

## Навсозӣ (пас аз тағйири экранҳо ё маълумот)

```bash
cd frontend && npm install && cd ..        # react, react-dom, esbuild
python3 standalone/build_data.py
node standalone/build.mjs                  # → site/
python3 standalone/tools/make_qr.py        # танҳо агар суроғаҳо иваз шаванд
```
Пас аз `git push` GitHub Actions сайтро ба Pages мебарорад ва APK-ро дар Releases нав мекунад.
