#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")"
if ! command -v python3 >/dev/null; then
  printf '%s\n' 'Для локального запуска нужен Python 3.' 'Установите Python 3 и снова откройте start.command.'
  exit 1
fi

if (( $# )) && [[ "$1" != --menu ]]; then
  exec python3 "$PWD/serve.py" "$@"
fi

port=${MASTERLES_PORT:-8140}
if [[ ! "$port" =~ ^[1-9][0-9]{0,4}$ ]] || (( port > 65535 )); then
  printf '%s\n' 'Для меню задайте порт от 1 до 65535 в MASTERLES_PORT.'
  exit 1
fi
url="http://127.0.0.1:$port/014/"

listener() {
  lsof -nP -t -iTCP:"$port" -sTCP:LISTEN 2>/dev/null | sed -n '1p'
}

project_listener() {
  local pid command_line
  pid=$(listener) || return 1
  [[ -n "$pid" ]] || return 1
  command_line=$(ps -p "$pid" -o command=) || return 1
  case "$command_line" in
    *" $PWD/serve.py"|*" $PWD/serve.py "*) printf '%s\n' "$pid" ;;
    *) return 1 ;;
  esac
}

start_server() {
  local log pid attempt
  if project_listener >/dev/null; then
    printf '%s\n' 'Сервер уже запущен.'
    return 0
  fi
  if listener >/dev/null; then
    printf 'Порт %s занят другим процессом. Выберите другой через MASTERLES_PORT.\n' "$port"
    return 1
  fi
  log=$(mktemp "${TMPDIR:-/tmp}/masterles014.XXXXXX")
  nohup python3 "$PWD/serve.py" --no-open --port "$port" </dev/null >"$log" 2>&1 &
  pid=$!
  disown "$pid" 2>/dev/null || true
  for ((attempt=0; attempt<30; attempt++)); do
    if project_listener >/dev/null; then
      rm -f "$log"
      printf 'Сервер запущен. %s\n' "$url"
      return 0
    fi
    if ! kill -0 "$pid" 2>/dev/null; then break; fi
    sleep .1
  done
  printf '%s\n' 'Сервер не запустился.'
  cat "$log"
  rm -f "$log"
  return 1
}

stop_server() {
  local pid attempt
  if ! pid=$(project_listener); then
    printf '%s\n' 'Сервер проекта уже остановлен.'
    return 0
  fi
  kill -TERM "$pid" 2>/dev/null || true
  for ((attempt=0; attempt<30; attempt++)); do
    if ! project_listener >/dev/null; then
      printf '%s\n' 'Сервер остановлен.'
      return 0
    fi
    sleep .1
  done
  printf '%s\n' 'Сервер ещё работает.'
  return 1
}

while true; do
  if project_listener >/dev/null; then status='работает'
  elif listener >/dev/null; then status='порт занят другим процессом'
  else status='остановлен'
  fi
  printf '\nМастер Лес 014 · %s\n%s\n\n' "$status" "$url"
  printf '%s\n' '1. Запустить сервер' '2. Остановить сервер' '3. Перезапустить сервер'     '4. Открыть сайт' '0. Выйти из меню'
  printf 'Выберите действие: '
  IFS= read -r choice || break
  case "$choice" in
    1) start_server || true ;;
    2) stop_server || true ;;
    3) if stop_server; then start_server || true; fi ;;
    4) if project_listener >/dev/null || start_server; then open "$url" || true; fi ;;
    0) break ;;
    *) printf '%s\n' 'Введите число от 0 до 4.' ;;
  esac
done
