# TJ STUDENT AI FREE

Барномаи ройгони таълимӣ (PWA + Android). Сервер, ҳисоб, API-калид, реклама ва пардохт надорад.

- Саҳифаи насб (як QR барои ҳамаи дастгоҳҳо): https://huquqtjk.github.io/huquq/tj-student-ai-free/download.html
- iPhone ва компютер (веб): https://huquqtjk.github.io/huquq/tj-student-ai-free/
- Android (APK): https://github.com/huquqtjk/huquq/releases/download/tj-student-ai-free/TJ-Student-AI-Free.apk
- QR: [`qr/TJ_STUDENT_AI_FREE_QR_all_devices.png`](qr/TJ_STUDENT_AI_FREE_QR_all_devices.png)

## Насб дар Android
1. Файли `TJ-Student-AI-Free.apk`-ро ба телефон гиред ва кушоед.
2. Агар телефон пурсад, ба браузер ё файл-менеҷер иҷозати «насб аз манбаъҳои номаълум» диҳед.
3. «Насб»-ро пахш кунед. Интернет лозим нест. Талабот: Android 7 ё навтар ва Android System WebView 100+.

Play Protect метавонад огоҳӣ диҳад, чунки барнома дар Play Market нест.

## Насб дар iPhone
1. https://huquqtjk.github.io/huquq/tj-student-ai-free/ -ро маҳз дар **Safari** кушоед ва интизор шавед, ки саҳифа пурра бор шавад.
2. Тугмаи Share (мураббаъ бо тир) → **Add to Home Screen** → Add.
3. Барномаро аз экрани асосӣ кушоед. Баъди кушодани аввал бе интернет кор мекунад.

Файли IPA ва App Store дар ин версия нест: нашр дар App Store обунаи солонаи пулакии Apple Developer-ро талаб мекунад.

## Windows ва macOS
Суроғаро дар Chrome ё Edge кушоед → тугмаи «Install» дар сатри суроға. Дар Safari (macOS): File → Add to Dock.

## Истифода
1. **Профил:** ном, муассиса; эмблемаи расмиро бор кунед (дар барнома эмблемаи тайёр нест).
2. **Китобхона:** PDF, DOCX, TXT ворид кунед.
3. **Сохтан:** яке аз 19 намуд → мавзӯъ → манбаъ → «Сохтан».
4. Ҷойҳои зарди қавсдорро пур кунед, матнро бо калимаҳои худ баён намоед.
5. **Таҳрир:** имло, услуб, кӯтоҳ/васеъ кардан, сохтор, хулоса, адабиёт.
6. Содирот: DOCX, PDF, PPTX, TXT.
7. **Танзимот → Нусхаи эҳтиётӣ:** мунтазам созед.

## AI-и маҳаллӣ (ихтиёрӣ, ройгон)
Танзимот → AI-и маҳаллӣ → модел → «Боргирӣ». Як бор интернет лозим аст, баъд дар дастгоҳ кор мекунад.

| Модел | Ҳаҷм | Барои чӣ | Иҷозатнома |
|---|---|---|---|
| Qwen3 0.6B | 397 MB | телефони заифтар | Apache-2.0 |
| Qwen3.5 0.8B | 533 MB | телефони миёна | Apache-2.0 |
| Gemma 3 1B | 806 MB | телефони пурқувват | Gemma Terms |
| Hy-MT3 1.8B | 1.1 GB | тарҷума (бо тоҷикӣ) | Apache-2.0 |
| Gemma 3 4B | 2.5 GB | компютер | Gemma Terms |

## Маҳдудиятҳои версияи offline
- Бе модел барнома матн **эҷод намекунад**: ҷумлаҳоро аз манбаи шумо интихоб мекунад ё қолаб медиҳад.
- Моделҳои хурд, махсусан бо тоҷикӣ, хато мекунанд ва метавонанд далел бофанд.
- Тарҷумаи матн танҳо бо модел; бе он фақат луғати истилоҳот.
- PDF-и сканшуда хонда намешавад (OCR нест); файлҳои .doc-и кӯҳна қабул намешаванд.
- Имлои тоҷикӣ: луғати хурд + қоидаҳо; русӣ ва англисӣ: луғати пурраи Hunspell.
- Дар PDF ҳуруфи Liberation Serif (ҳамандозаи Times New Roman) истифода мешавад, чунки Times New Roman моликияти хусусист. Дар DOCX маҳз Times New Roman нишон дода шудааст.
- Рақамҳои мундариҷаи DOCX ҳисоби тахминист: дар Word мундариҷаро пахш карда «Update Table» кунед.
- Рӯйхати коллеҷҳо аз нашри ntc.tj (25.01.2025), муассисаҳои олӣ аз 25.01.2026.
- Маълумот дар хотираи браузер аст: тоза кардани он ҳуҷҷатҳоро нест мекунад.

## Санҷишҳо (23.12.2026)
`npm run build && node tests/run.mjs` — 22 санҷиш дар Chrome (андозаи телефон), сервер хомӯш: ҳама гузаштанд.
`python3 tests/tiny-gguf.py /tmp/tiny.gguf && node tests/ai.mjs /tmp/tiny.gguf` — муҳаррики AI бо модели хурди тасодуфӣ: гузашт.
Дар эмулятори Android 14 (бе интернет): кушодан, нигоҳдории DOCX, PDF, PPTX, TXT дар Download, маълумот баъди бастан, бор шудани муҳаррики AI: гузаштанд.
**Санҷида нашудааст:** iPhone-и воқеӣ, моделҳои воқеии AI ва сифати матни онҳо, ҷустуҷӯи зиндаи Wikipedia ва Crossref.

## Китобхонаҳо
React, React DOM (MIT) · Vite, TypeScript (MIT, Apache-2.0) · idb (ISC) · docx (MIT) · pdfmake (MIT) · PptxGenJS (MIT) · PDF.js (Apache-2.0) · Mammoth (BSD-2) · wllama ва wllama-compat / llama.cpp (MIT) · nspell (MIT) · dictionary-ru (BSD-3), dictionary-en (MIT AND BSD) · Montserrat (OFL) · Liberation Serif (OFL)

Python (python-docx, ReportLab, python-pptx) дар телефон бе сервер кор намекунад, бинобар ин муодилҳои JavaScript истифода шуданд.

## Барои барномасоз
`npm ci` → `npm run dev` → `npm run site` (сомонаи тайёр дар `site/`, онро бо код якҷоя commit кунед).
- `site/` бо `.github/workflows/build.yml` ба GitHub Pages мебарояд.
- APK-ро `.github/workflows/tj-student-ai-free.yml` аз `site/` месозад, дар эмулятори Android месанҷад ва дар Releases (tag `tj-student-ai-free`) нашр мекунад. Имзо: калиди HUQUQ_KEYSTORE аз Secrets.
- `python3 tools/make_qr.py` — QR.
