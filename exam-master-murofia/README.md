# EXAM MASTER: Мурофиаи маданӣ

Омодагӣ ба имтиҳони тестӣ аз фанни «Мурофиаи маданӣ» (ҳуқуқи мурофиавии гражданӣ): 350 савол, 16 мавзӯъ. Developer: LAKIMOV.

- Насб (Android, iPhone, компютер): https://huquqtjk.github.io/huquq/exam-master-murofia/download.html
- QR барои ҳамаи дастгоҳҳо: [`qr/EXAM_MASTER_Murofia_QR_all_devices.png`](qr/EXAM_MASTER_Murofia_QR_all_devices.png)
- APK: https://github.com/huquqtjk/huquq/releases/download/exam-master-murofia/EXAM-MASTER-MUROFIA.apk

Имкониятҳо айнан мисли [`exam-master/`](../exam-master/): имтиҳонҳои 5–25-савола, санҷиши ниҳоӣ (100 хол), омӯзиш аз рӯйи мавзӯъ, такрори фосилавӣ, таҳлил, панели Admin, воридот ва содирот, нусхаи эҳтиётӣ, тоҷикӣ ва русӣ, бе интернет.

## Сохтан

Рамзи барнома аз `exam-master/web` гирифта мешавад, дар ин ҷо танҳо саволҳо, нишона ва номҳо фарқ мекунанд:

```
node exam-master-murofia/tools/build.mjs      # web/ аз асоси умумӣ ва data/*.json
node exam-master-murofia/tools/validate.mjs   # саволҳо, калид, файлҳои офлайн
python3 exam-master-murofia/tools/make_qr.py  # QR-код
```

Номи база (`exam-master-murofia`), кэш (`em-murofia-…`) ва пакети Android (`tj.exammaster.murofia`) аз барномаи якум ҷудоанд.

Рӯйхати ислоҳи имло ва саволҳо барои санҷиш: [`docs/ISLOHOT.md`](docs/ISLOHOT.md).
