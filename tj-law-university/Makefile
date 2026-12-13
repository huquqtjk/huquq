# TJ LAW UNIVERSITY — фармонҳои асосӣ
APPS = core accounts faculty academics library legislation practice languages assessments research_career ai

.PHONY: up down logs migrations migrate seed demo demo-remove superuser test test-unit backup restore e2e

up:                ## Сохтан ва оғоз кардан
	docker compose up -d --build

down:
	docker compose down

logs:
	docker compose logs -f --tail=200 backend frontend nginx

migrations:        ## Migration-ҳоро дар репозиторий месозад (як бор пас аз клон ва пас аз тағйири моделҳо)
	docker compose run --rm --user root -v $(PWD)/backend:/app -e AUTO_MAKEMIGRATIONS=0 backend python manage.py makemigrations $(APPS)

migrate:
	docker compose exec backend python manage.py migrate

seed:              ## Маълумоти ибтидоӣ: факултет, кафедраҳо, ҷадвали 2026–2027, қонунҳо, забонҳо, шаблонҳо
	docker compose exec backend python manage.py seed_initial_data

demo:              ## Ҳисобҳои DEMO (танҳо барои санҷиш!)
	docker compose exec backend python manage.py demo_data --create

demo-remove:
	docker compose exec backend python manage.py demo_data --remove

superuser:
	docker compose exec backend python manage.py createsuperuser

test:              ## Ҳамаи тестҳои backend (бо PostgreSQL)
	docker compose run --rm -e AUTO_MAKEMIGRATIONS=1 backend sh -c "pip install -q -r requirements-dev.txt && pytest"

test-unit:         ## Тестҳои модулҳои мустақил (бе Django)
	cd backend && python -m pytest tests/unit -p no:django

backup:
	docker compose exec backup /bin/sh /usr/local/bin/backup.sh

restore:           ## make restore FILE=backups/db-YYYYmmdd-HHMM.sql.gz
	./scripts/restore.sh $(FILE)

e2e:
	cd frontend && npx playwright test
