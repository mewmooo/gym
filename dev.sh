#!/usr/bin/env bash
# FitQuest dev startup — keeps API + web alive and restarts them if they die.
set -uo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
API_LOG=/tmp/fitquest-api.log
WEB_LOG=/tmp/fitquest-web.log

is_up() { curl -sf -m 2 "$1" -o /dev/null; }

start_api() {
  if is_up http://localhost:4000/api/v1/health; then
    echo "✓ API already running"
    return
  fi
  echo "→ starting API…"
  ( cd "$ROOT/backend" && setsid nohup npx tsx src/server.ts > "$API_LOG" 2>&1 < /dev/null & )
}

start_web() {
  if is_up http://localhost:5173; then
    echo "✓ Web already running"
    return
  fi
  echo "→ starting web…"
  ( cd "$ROOT/frontend" && setsid nohup npx vite --host 0.0.0.0 > "$WEB_LOG" 2>&1 < /dev/null & )
}

start_api
start_web

for i in $(seq 1 30); do
  api=0; web=0
  is_up http://localhost:4000/api/v1/health && api=1
  is_up http://localhost:5173 && web=1
  if [ $api -eq 1 ] && [ $web -eq 1 ]; then
    echo ""
    echo "🏋️  FitQuest ready"
    echo "   API : http://localhost:4000/api/v1/health"
    echo "   Web : http://localhost:5173"
    exit 0
  fi
  sleep 1
done

echo "⚠️  Timed out waiting for services."
echo "--- API log ---"; tail -20 "$API_LOG" 2>/dev/null
echo "--- WEB log ---"; tail -20 "$WEB_LOG" 2>/dev/null
exit 1