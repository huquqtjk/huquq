#!/bin/sh
# Сертификати худимзо барои санҷиши маҳаллӣ. Дар сервери воқеӣ сертификати Let's Encrypt гузоред.
set -eu
mkdir -p nginx/certs
openssl req -x509 -nodes -newkey rsa:2048 -days 365 \
  -keyout nginx/certs/privkey.pem -out nginx/certs/fullchain.pem \
  -subj "/C=TJ/O=TJ LAW UNIVERSITY/CN=${1:-localhost}"
echo "nginx/certs/fullchain.pem ва privkey.pem сохта шуданд."
