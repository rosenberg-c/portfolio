#!/usr/bin/env bash
# Run the docs screenshot lifecycle: start server, capture, stop server.
#
# Cleanup is armed before start so a failure or interruption cannot leave the
# screenshot server running.
#
# Environment:
#   MAKE               make executable (default: make)
#   SCREENSHOT_SERVER  screenshot container name (default: local_screenshot-server)
#   IMAGE, URL, OUTPUT, WIDTH, HEIGHT, VP
#                      values forwarded to the screenshot make targets
#
# Exit status:
#   start status, else screenshot status, else screenshot-server-stop status.
set -u

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

make_bin="${MAKE:-make}"
export SCREENSHOT_SERVER="${SCREENSHOT_SERVER:-local_screenshot-server}"
export IMAGE="${IMAGE:-local_screenshot-cli}"
export URL="${URL:-http://host.docker.internal:5199}"
export OUTPUT="${OUTPUT:-docs/screenshots/screenshot.png}"
export WIDTH="${WIDTH:-940}"
export HEIGHT="${HEIGHT:-900}"
export VP="${VP:-vp}"

start_status=0
screenshot_status=0
cleanup_status=0
cleanup_done=0

cleanup() {
  if [ "$cleanup_done" -eq 0 ]; then
    cleanup_done=1
    "$make_bin" screenshot-server-stop || cleanup_status=$?
  fi
}

handle_signal() {
  local signal_name="$1"
  trap - INT TERM
  cleanup
  if [ "$signal_name" = "INT" ]; then
    exit 130
  fi
  exit 143
}

trap 'handle_signal INT' INT
trap 'handle_signal TERM' TERM
trap 'cleanup' EXIT

"$make_bin" screenshot-server-start || start_status=$?

if [ "$start_status" -eq 0 ]; then
  "$make_bin" screenshot-puppeteer || screenshot_status=$?
fi

cleanup
trap - INT TERM EXIT

if [ "$start_status" -ne 0 ]; then
  exit "$start_status"
fi
if [ "$screenshot_status" -ne 0 ]; then
  exit "$screenshot_status"
fi
exit "$cleanup_status"
