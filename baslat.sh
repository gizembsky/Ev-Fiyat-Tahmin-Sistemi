#!/bin/bash
# EVA'yı tek komutla başlatır. Durdurmak: Control + C
cd "$(dirname "$0")" || exit 1
source .venv/bin/activate
echo "▶ API başlatılıyor…"
(cd backend && uvicorn app.main:app --port 8000) &
API_PID=$!
trap 'kill $API_PID 2>/dev/null' EXIT
sleep 3
if ! kill -0 $API_PID 2>/dev/null; then
  echo "HATA: API başlamadı. Başka bir terminalde açık olabilir: orada Control + C yapın."
  exit 1
fi
echo "▶ Arayüz başlatılıyor, tarayıcı açılacak…"
cd frontend && npm run dev -- --open