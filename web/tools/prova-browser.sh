#!/usr/bin/env bash
# Avvia il server con COOP/COEP su dist/ e prova la pagina in Chromium headless.
# Uso: tools/prova-browser.sh [cartella-output]
set -euo pipefail
QUI="$(cd "$(dirname "$0")" && pwd)"
OUT="${1:-$(mktemp -d)}"
mkdir -p "$OUT"
python3 "$QUI/serve.py" "$QUI/../dist" 8811 > "$OUT/server.log" 2>&1 &
SERVER=$!
trap 'kill $SERVER 2>/dev/null' EXIT
sleep 0.6
timeout $((150 + ${DURATA:-0})) node "$QUI/prova-browser.mjs" http://127.0.0.1:8811/ "$OUT"
echo "foto in $OUT"
