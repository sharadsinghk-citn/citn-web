#!/usr/bin/env bash
# Run OpenWA WITHOUT Docker, next to the CITN portal.
#   ./run-local.sh start    install (first time), build, start in background, wait for health
#   ./run-local.sh stop     stop the background process
#   ./run-local.sh status   readiness check
# Requires Node.js >= 22.19 and a C/C++ toolchain only if better-sqlite3 has to compile.
set -euo pipefail
cd "$(dirname "$0")"
PORT="${PORT:-2785}"

ensure_ready() {
  command -v node >/dev/null || { echo "Node.js 22 LTS (22.19+) is required"; exit 1; }
  node -e "const [a,b]=process.versions.node.split('.').map(Number);process.exit(a===22&&b>=19||a>22?0:1)" \
    || { echo "Node.js 22.19+ is required; found $(node -v). Install Node 22 LTS."; exit 1; }
  [ -f .env ] || { cp .env.local.example .env; echo "Created openwa/.env from .env.local.example"; }
  [ -x node_modules/.bin/nest ] || npm ci
  [ -f dist/main.js ] || npm run build
  [ -f dashboard/dist/index.html ] || npm run dashboard:build
  mkdir -p data
}

case "${1:-start}" in
  start)
    ensure_ready
    if [ -f data/openwa.pid ] && kill -0 "$(cat data/openwa.pid)" 2>/dev/null; then
      echo "OpenWA already running (pid $(cat data/openwa.pid))"
    else
      nohup node dist/main >> data/openwa.log 2>&1 &
      echo $! > data/openwa.pid
      echo "Starting OpenWA (pid $!), log: openwa/data/openwa.log"
    fi
    for _ in $(seq 1 60); do
      if curl -fsS "http://127.0.0.1:${PORT}/api/health/ready" >/dev/null 2>&1; then
        echo "OpenWA ready: dashboard http://127.0.0.1:${PORT}  (API key: openwa/data/.api-key)"
        exit 0
      fi
      sleep 1
    done
    echo "OpenWA did not become ready; see data/openwa.log"; exit 1
    ;;
  stop)
    if [ -f data/openwa.pid ] && kill -0 "$(cat data/openwa.pid)" 2>/dev/null; then
      kill "$(cat data/openwa.pid)" && rm -f data/openwa.pid && echo "OpenWA stopped"
    else
      echo "OpenWA is not running"
    fi
    ;;
  status)
    curl -fsS "http://127.0.0.1:${PORT}/api/health/ready" && echo
    ;;
  *)
    echo "Usage: $0 [start|stop|status]"; exit 2 ;;
esac
