# 11. Санҷишҳо (Testing)

## Чӣ дар ҳолати ҷорӣ санҷида шудааст

| Сатҳ | Файл | Шумора | Натиҷа |
|---|---|---|---|
| Мантиқи сервер (бе Django) | `backend/tests_core/test_core.py` | 23 | ✅ гузашт |
| E2E браузер (Chromium) | `tests/e2e/test_demo.py` | 20 сенария | ✅ гузашт, 0 хатои JS |
| Тарҷумаҳо | `web/scripts/check-i18n.mjs` | 858 калид × 3 | ✅ |
| API-и Django | `backend/apps/api/tests.py` | 12 | ✍️ иҷро кунед (поён) |
| Flutter | `mobile/test/l10n_test.dart` | 3 | ✍️ иҷро кунед |

Сенарияҳои E2E: саҳифаҳои оммавӣ дар 3 забон; рад кардани пароли нодуруст; воридшавӣ бо SMS; корт, таҳлилҳо (қайди H/L), FHIR; корти фаврӣ ва QR; QR барои духтур; ёдраскунӣ онлайн → **офлайн** (навбат) → ҳамоҳангсозӣ; санҷиши он ки нусхаи офлайн рамзгузорӣ шудааст; навбат ба духтур; экрани мобилӣ (бе лағжиши уфуқӣ); духтур бе иҷозат рад мешавад → дастрасии фавқулода маҳдуд; QR → дастрасии пурра → сабти имзошуда → ислоҳ → таърих; бемор журнали дастрасиро мебинад ва бекор мекунад; бақайдгирии шаҳрванди нав → тасдиқи шахсият дар муассиса → корт; маъмурияти марказӣ (омор, илова кардани муассиса, ҳимояи нақшҳо); маъмури система (санҷиши занҷири аудит ва ошкор кардани тағйир); QR бе воридшавӣ маълумоти тиббӣ нишон намедиҳад.

## Иҷро кардан

```bash
# 1) Сервер
cd backend && pip install -r requirements-dev.txt
python manage.py makemigrations accounts registry health audit
python -m pytest -q                     # tests_core + apps/api/tests.py

# 2) Веб
cd web && npm install && npm run typecheck && npm run i18n:check && npm run build
npm run test:e2e                        # талаб: pip install playwright && playwright install chromium

# 3) Барнома
cd mobile && flutter pub get && flutter analyze && flutter test
```

## Санҷишҳои иловагӣ пеш аз истифодаи воқеӣ
- Pentest-и мустақил (OWASP ASVS L2), SAST (Bandit, Semgrep), санҷиши вобастагиҳо (`pip-audit`, `npm audit`).
- Санҷиши дастрасӣ: axe-core / Lighthouse, screen reader (TalkBack, VoiceOver, NVDA).
- Санҷиши сарборӣ (k6/Locust): 1000+ корбари ҳамзамон, вақти ҷавоб < 300 мс барои `/me/card`.
- Санҷиши барқароркунӣ аз нусхаи захиравӣ.
- Санҷиши корбарон бо духтурон ва шаҳрвандони воқеӣ дар пилот.
