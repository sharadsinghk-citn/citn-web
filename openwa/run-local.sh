#!/usr/bin/env bash
# OpenWA for CITN: Supabase Postgres, no Docker, no Chromium.
#   ./run-local.sh start    first run: create .env, install, build, preflight, start in background
#   ./run-local.sh stop     stop the background process
#   ./run-local.sh status   readiness check
# Requires Node.js 22.19+ only. No C/C++ toolchain is needed.
set -euo pipefail
cd "$(dirname "$0")"
PORT_DEFAULT=2785

fail() { echo; echo "STOP: $*"; exit 1; }

check_node() {
  command -v node >/dev/null 2>&1 || fail "Node.js is not installed. Install Node 22 LTS from nodejs.org."
  node -e "const [a,b]=process.versions.node.split('.').map(Number);process.exit(a===22&&b>=19||a>22?0:1)" \
    || fail "Node.js 22.19+ is required; found $(node -v). Install Node 22 LTS and open a NEW terminal."
}

ensure_env() {
  if [ ! -f .env ]; then
    cp .env.supabase.example .env
    echo "Created openwa/.env from .env.supabase.example."
  fi
  if grep -q "=REPLACE_ME" .env; then
    fail "Open openwa/.env and replace every REPLACE_ME value (Supabase host, user, password), then run again."
  fi
}

ensure_build() {
  if [ ! -x node_modules/.bin/nest ]; then
    echo "Installing dependencies (npm ci)..."
    npm ci
  fi
  if [ ! -f dist/main.js ]; then
    echo "Building server..."
    npm run build
  fi
  if [ ! -f dashboard/dist/index.html ]; then
    echo "Building dashboard..."
    npm run dashboard:build
  fi
  mkdir -p data
}

start() {
  check_node
  ensure_env
  ensure_build
  npm run --silent preflight || fail "Fix the FAIL lines above, then run again."

  local port="${PORT:-$PORT_DEFAULT}"
  if [ -f data/openwa.pid ] && kill -0 "$(cat data/openwa.pid)" 2>/dev/null; then
    echo "OpenWA already running (pid $(cat data/openwa.pid))."
  else
    nohup node dist/main >> data/openwa.log 2>&1 &
    echo $! > data/openwa.pid
    echo "Starting OpenWA (pid $!). Log: openwa/data/openwa.log"
  fi
  for _ in $(seq 1 90); do
    if curl -fsS "http://127.0.0.1:${port}/api/health/ready" >/dev/null 2>&1; then
      echo "OpenWA is ready: http://127.0.0.1:${port}"
      echo "Admin API key is in openwa/data/.api-key (never share it)."
      exit 0
    fi
    sleep 1
  done
  fail "OpenWA did not become ready in 90 seconds. Read openwa/data/openwa.log (last lines) and share them if stuck."
}

stop() {
  if [ -f data/openwa.pid ] && kill -0 "$(cat data/openwa.pid)" 2>/dev/null; then
    kill "$(cat data/openwa.pid)" && rm -f data/openwa.pid && echo "OpenWA stopped."
  else
    echo "OpenWA is not running."
  fi
}

status() {
  local port="${PORT:-$PORT_DEFAULT}"
  if curl -fsS "http://127.0.0.1:${port}/api/health/ready"; then echo; else echo "OpenWA is not ready."; exit 1; fi
}

case "${1:-start}" in
  start)  start ;;
  stop)   stop ;;
  status) status ;;
  *) echo "Usage: $0 [start|stop|status]"; exit 2 ;;
esac
