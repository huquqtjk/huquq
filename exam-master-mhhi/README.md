# EXAM MASTER: Механизмҳои ҳимояи ҳуқуқи инсон

Омодагӣ ба имтиҳони тестӣ аз фанни «Механизмҳои ҳимояи ҳуқуқи инсон»: 400 савол, 18 мавзӯъ. Developer: LAKIMOV.

- Насб (Android, iPhone, компютер): https://huquqtjk.github.io/huquq/exam-master-mhhi/download.html
- QR барои ҳамаи дастгоҳҳо: [`qr/EXAM_MASTER_MHHI_QR_all_devices.png`](qr/EXAM_MASTER_MHHI_QR_all_devices.png)
- APK: https://github.com/huquqtjk/huquq/releases/download/exam-master-mhhi/EXAM-MASTER-MHHI.apk

Имкониятҳо айнан мисли [`exam-master/`](../exam-master/): имтиҳонҳои 5–25-савола, санҷиши ниҳоӣ (100 хол), омӯзиш аз рӯйи мавзӯъ, такрори фосилавӣ, таҳлил, панели Admin, воридот ва содирот, нусхаи эҳтиётӣ, тоҷикӣ ва русӣ, бе интернет.

## Сохтан

Рамзи барнома аз `exam-master/web` гирифта мешавад, дар ин ҷо танҳо саволҳо, нишона ва номҳо фарқ мекунанд, инчунин вариантҳои айнан якхела баробар ҳисоб мешаванд:

```
node exam-master-mhhi/tools/build.mjs      # web/ аз асоси умумӣ ва data/*.json
node exam-master-mhhi/tools/validate.mjs   # саволҳо, калид, файлҳои офлайн
python3 exam-master-mhhi/tools/make_qr.py  # QR-код
```

Номи база (`exam-master-mhhi`), кэш (`em-mhhi-…`) ва пакети Android (`tj.exammaster.mhhi`) аз барномаҳои дигар ҷудоанд.

Рӯйхати ислоҳи имло ва саволҳо барои санҷиш: [`docs/ISLOHOT.md`](docs/ISLOHOT.md).
