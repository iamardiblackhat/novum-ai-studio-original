#!/usr/bin/env bash
set -euo pipefail
STUDIO_DIR="$(cd "$(dirname "$0")" && pwd)"
AGNES_DIR="${AGNES_DIR:-$HOME/agnes-video-generator}"
AGNES_PORT="${AGNES_PORT:-8765}"
STUDIO_PORT="${STUDIO_PORT:-3000}"
if [[ ! -f "$AGNES_DIR/server.py" ]]; then
  echo "Agnes not found at $AGNES_DIR. Set AGNES_DIR to your Agnes checkout." >&2
  exit 1
fi
if [[ -n "${AGNES_PYTHON:-}" ]]; then
  PYTHON_BIN="$AGNES_PYTHON"
elif [[ -x "$AGNES_DIR/.venv/bin/python" ]]; then
  PYTHON_BIN="$AGNES_DIR/.venv/bin/python"
elif [[ -x "$HOME/agnes-venv/bin/python" ]]; then
  PYTHON_BIN="$HOME/agnes-venv/bin/python"
else
  echo "Install Agnes dependencies in a virtual environment first. See docs/agnes-integration.md." >&2
  exit 1
fi
if [[ ! -x "$STUDIO_DIR/node_modules/.bin/next" ]]; then
  echo "Install studio dependencies first: npm ci" >&2
  exit 1
fi
AGNES_PID=""
cleanup() { if [[ -n "$AGNES_PID" ]]; then kill "$AGNES_PID" 2>/dev/null || true; wait "$AGNES_PID" 2>/dev/null || true; fi; }
trap cleanup EXIT
trap 'exit 130' INT TERM
if [[ -z "${AGNES_BASE_URL:-}" ]]; then
  CONFIGURED_AGNES_URL="$(cd "$STUDIO_DIR" && node -e 'require("@next/env").loadEnvConfig(process.cwd(), true, {info:()=>{},error:()=>{}}); process.stdout.write(process.env.AGNES_BASE_URL || "")')"
  export AGNES_BASE_URL="${CONFIGURED_AGNES_URL:-http://127.0.0.1:$AGNES_PORT}"
fi
if [[ "$AGNES_BASE_URL" == "http://127.0.0.1:$AGNES_PORT" ]]; then
  if ! curl --fail --silent --max-time 2 "$AGNES_BASE_URL/api/health" >/dev/null; then
    (cd "$AGNES_DIR" && HOST=127.0.0.1 PORT="$AGNES_PORT" exec "$PYTHON_BIN" server.py) &
    AGNES_PID=$!
    for attempt in {1..20}; do
      if curl --fail --silent --max-time 1 "$AGNES_BASE_URL/api/health" >/dev/null; then break; fi
      if ! kill -0 "$AGNES_PID" 2>/dev/null; then echo "Agnes exited during startup." >&2; exit 1; fi
      sleep 1
    done
    curl --fail --silent --max-time 2 "$AGNES_BASE_URL/api/health" >/dev/null || { echo "Agnes did not become ready." >&2; exit 1; }
  fi
fi
cd "$STUDIO_DIR"
echo "Studio: http://127.0.0.1:$STUDIO_PORT/?section=agnes"
./node_modules/.bin/next dev --webpack --hostname 127.0.0.1 --port "$STUDIO_PORT"
