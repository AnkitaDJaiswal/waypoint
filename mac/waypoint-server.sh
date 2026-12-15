#!/bin/bash
# In plain words: the light switch for Waypoint's server.
#   start  -> turn the server on (if it is not on already) and wait until it answers
#   stop   -> turn off the server that this app turned on
#   status -> say whether the server is on
# The Mac app (Waypoint.app) calls this script; you can also run it yourself from Terminal.
#
#   Waypoint.app/Contents/Resources/
#     waypoint-server.sh   <- this file
#     waypoint.jar         <- the whole app (server + screens) in one file
#     java-path.txt        <- which Java to use, written when the app was built

set -u

HERE="$(cd "$(dirname "$0")" && pwd)"
JAR="$HERE/waypoint.jar"
PORT="${WAYPOINT_PORT:-8765}"
URL="http://127.0.0.1:$PORT"
HOME_DIR="$HOME/Waypoint"            # same folder the app already keeps its data in
LOG_DIR="$HOME_DIR/logs"
LOG_FILE="$LOG_DIR/waypoint.log"
PID_FILE="$HOME_DIR/waypoint.pid"   # remembers which process we started, so Quit stops only that one
START_TIMEOUT=120                   # seconds; the first start on a slow day can take a while

# Is a Waypoint server answering on our port? (Any program could use the port, so ask a Waypoint URL.)
is_up() {
  curl -fsS --max-time 2 "$URL/api/system/info" >/dev/null 2>&1
}

# Find Java 21+: the one recorded at build time first, then the usual macOS places.
find_java() {
  local recorded=""
  [ -f "$HERE/java-path.txt" ] && recorded="$(cat "$HERE/java-path.txt")"
  for candidate in \
      "$recorded" \
      "$(/usr/libexec/java_home -v 21+ 2>/dev/null)/bin/java" \
      /opt/homebrew/opt/openjdk@21/bin/java \
      /opt/homebrew/opt/openjdk/bin/java \
      /usr/local/opt/openjdk@21/bin/java; do
    if [ -n "$candidate" ] && [ -x "$candidate" ]; then
      echo "$candidate"
      return 0
    fi
  done
  return 1
}

# The process id we saved, but only if that process is still our Waypoint jar.
our_pid() {
  [ -f "$PID_FILE" ] || return 1
  local pid
  pid="$(cat "$PID_FILE")"
  if [ -n "$pid" ] && ps -p "$pid" -o command= 2>/dev/null | grep -q "waypoint.jar"; then
    echo "$pid"
    return 0
  fi
  rm -f "$PID_FILE"   # left over from a crash or a restart of the Mac
  return 1
}

start() {
  if is_up; then
    echo "already-running"
    return 0
  fi
  local java
  if ! java="$(find_java)"; then
    echo "Java 21 was not found. Install it with: brew install openjdk@21" >&2
    return 2
  fi
  mkdir -p "$LOG_DIR"
  # nohup + & : the server keeps running in the background, with its messages in the log file.
  nohup "$java" -jar "$JAR" >>"$LOG_FILE" 2>&1 &
  echo $! >"$PID_FILE"

  local waited=0
  while [ "$waited" -lt "$START_TIMEOUT" ]; do
    if is_up; then
      echo "started"
      return 0
    fi
    if ! our_pid >/dev/null; then   # the server stopped by itself, so something went wrong
      echo "Waypoint stopped while starting. Last lines of $LOG_FILE:" >&2
      tail -n 15 "$LOG_FILE" >&2
      return 1
    fi
    sleep 1
    waited=$((waited + 1))
  done
  echo "Waypoint did not answer within $START_TIMEOUT seconds. See $LOG_FILE" >&2
  return 1
}

stop() {
  local pid
  if ! pid="$(our_pid)"; then
    echo "not-ours"   # nothing we started (maybe it runs from Terminal); leave it alone
    return 0
  fi
  kill "$pid"         # a polite stop: Spring Boot closes the database cleanly
  for _ in $(seq 1 20); do
    ps -p "$pid" >/dev/null 2>&1 || break
    sleep 0.5
  done
  ps -p "$pid" >/dev/null 2>&1 && kill -9 "$pid"
  rm -f "$PID_FILE"
  echo "stopped"
}

status() {
  if is_up; then echo "running"; else echo "stopped"; fi
}

case "${1:-}" in
  start) start ;;
  stop) stop ;;
  status) status ;;
  *) echo "Usage: $0 start|stop|status" >&2; exit 64 ;;
esac
