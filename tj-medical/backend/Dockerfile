# TJ MEDICAL backend. Build context: repository root (needs backend/ and shared/).
FROM python:3.12-slim
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1 PIP_NO_CACHE_DIR=1
RUN apt-get update && apt-get install -y --no-install-recommends postgresql-client && rm -rf /var/lib/apt/lists/* \
 && useradd --create-home --uid 10001 app
WORKDIR /srv/backend
COPY backend/requirements.txt .
RUN pip install -r requirements.txt
COPY backend/ /srv/backend/
COPY shared/ /srv/shared/
RUN mkdir -p /srv/backend/media /srv/backend/secrets /srv/backend/staticfiles && chown -R app:app /srv/backend
USER app
EXPOSE 8000
ENTRYPOINT ["/srv/backend/entrypoint.sh"]
CMD ["gunicorn", "tjmedical.wsgi:application", "--bind", "0.0.0.0:8000", "--workers", "3", "--timeout", "60", "--access-logfile", "-"]
