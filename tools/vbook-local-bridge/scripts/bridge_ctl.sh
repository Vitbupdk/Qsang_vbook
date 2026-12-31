#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
DATA_DIR="$ROOT_DIR/data"
PID_FILE="$DATA_DIR/bridge.pid"
LOG_FILE="$DATA_DIR/bridge.log"
AGY_ENV_FILE="$DATA_DIR/antigravity_env.json"
DEFAULT_CONFIG="$ROOT_DIR/config.json"
FALLBACK_CONFIG="$ROOT_DIR/config.example.json"
MAX_LOG_BYTES=5242880

mkdir -p "$DATA_DIR"

CONFIG_PATH="${VBOOK_BRIDGE_CONFIG:-}"
if [[ -z "$CONFIG_PATH" ]]; then
  if [[ -f "$DEFAULT_CONFIG" ]]; then
    CONFIG_PATH="$DEFAULT_CONFIG"
  else
    CONFIG_PATH="$FALLBACK_CONFIG"
  fi
fi

USE_WAKE_LOCK=0
CMD=""
for arg in "$@"; do
  case "$arg" in
    --wake-lock) USE_WAKE_LOCK=1 ;;
    start|stop|restart|status|logs) CMD="$arg" ;;
    *)
      echo "Usage: $0 {start|stop|restart|status|logs} [--wake-lock]" >&2
      exit 1
      ;;
  esac
done

if [[ -z "$CMD" ]]; then
  echo "Usage: $0 {start|stop|restart|status|logs} [--wake-lock]" >&2
  exit 1
fi

rotate_log_if_needed() {
  if [[ -f "$LOG_FILE" ]]; then
    local size
    size=$(wc -c < "$LOG_FILE" | tr -d ' ')
    if [[ "$size" -gt "$MAX_LOG_BYTES" ]]; then
      mv -f "$LOG_FILE" "$LOG_FILE.1"
    fi
  fi
}

snapshot_agy_env() {
  if [[ -n "${ANTIGRAVITY_LS_ADDRESS:-}" && -n "${ANTIGRAVITY_CSRF_TOKEN:-}" ]]; then
    python3 - "$AGY_ENV_FILE" <<'PY'
import json, os, sys
from pathlib import Path

path = Path(sys.argv[1])
payload = {
    "ls_address": os.environ["ANTIGRAVITY_LS_ADDRESS"],
    "csrf_token": os.environ["ANTIGRAVITY_CSRF_TOKEN"],
}
path.write_text(json.dumps(payload, indent=2), encoding="utf-8")
os.chmod(path, 0o600)
PY
  fi
}

is_running() {
  if [[ ! -f "$PID_FILE" ]]; then
    return 1
  fi
  local pid
  pid="$(cat "$PID_FILE" 2>/dev/null || true)"
  if [[ -z "$pid" ]]; then
    return 1
  fi
  kill -0 "$pid" 2>/dev/null
}

start_bridge() {
  if is_running; then
    echo "Bridge already running (PID $(cat "$PID_FILE"))."
    return 0
  fi
  rotate_log_if_needed
  snapshot_agy_env
  if [[ "$USE_WAKE_LOCK" -eq 1 ]] && command -v termux-wake-lock >/dev/null 2>&1; then
    termux-wake-lock || true
  fi
  cd "$ROOT_DIR"
  nohup python3 -m bridge --config "$CONFIG_PATH" >> "$LOG_FILE" 2>&1 &
  local pid=$!
  echo "$pid" > "$PID_FILE"
  sleep 0.6
  if kill -0 "$pid" 2>/dev/null; then
    echo "Bridge started (PID $pid, config=$CONFIG_PATH, log=$LOG_FILE)."
  else
    rm -f "$PID_FILE"
    echo "Failed to start Bridge. Recent log:" >&2
    tail -n 30 "$LOG_FILE" >&2 || true
    exit 1
  fi
}

stop_bridge() {
  if ! is_running; then
    rm -f "$PID_FILE"
    echo "Bridge is not running."
    return 0
  fi
  local pid
  pid="$(cat "$PID_FILE")"
  kill "$pid" 2>/dev/null || true
  for _ in $(seq 1 20); do
    if ! kill -0 "$pid" 2>/dev/null; then
      break
    fi
    sleep 0.2
  done
  if kill -0 "$pid" 2>/dev/null; then
    kill -9 "$pid" 2>/dev/null || true
  fi
  rm -f "$PID_FILE"
  if command -v termux-wake-unlock >/dev/null 2>&1; then
    termux-wake-unlock || true
  fi
  echo "Bridge stopped (was PID $pid)."
}

case "$CMD" in
  start)
    start_bridge
    ;;
  stop)
    stop_bridge
    ;;
  restart)
    stop_bridge
    start_bridge
    ;;
  status)
    if is_running; then
      pid="$(cat "$PID_FILE")"
      echo "Bridge running (PID $pid, log=$LOG_FILE)."
      port="$(python3 -c 'import json,sys; d=json.load(open(sys.argv[1])); print(d.get("server",{}).get("port",18765))' "$CONFIG_PATH" 2>/dev/null || echo 18765)"
      host="$(python3 -c 'import json,sys; d=json.load(open(sys.argv[1])); print(d.get("server",{}).get("host","127.0.0.1"))' "$CONFIG_PATH" 2>/dev/null || echo 127.0.0.1)"
      if [[ "$host" == "0.0.0.0" ]]; then host="127.0.0.1"; fi
      if command -v curl >/dev/null 2>&1; then
        curl -sS --max-time 2 "http://${host}:${port}/health" || true
        echo
      fi
    else
      echo "Bridge stopped."
      exit 1
    fi
    ;;
  logs)
    if [[ -f "$LOG_FILE" ]]; then
      tail -n 60 "$LOG_FILE"
    else
      echo "No log file at $LOG_FILE."
    fi
    ;;
esac
