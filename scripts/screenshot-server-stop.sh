#!/usr/bin/env bash
# Stop the screenshot server only when owned by this checkout.
set -u

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

server_name="${SCREENSHOT_SERVER:-local_screenshot-server}"
owner="$ROOT"

inspect_rc=0
inspect_out="$(docker inspect -f '{{.Id}}' "$server_name" 2>&1)" || inspect_rc=$?
if [ "$inspect_rc" -ne 0 ]; then
  if printf '%s' "$inspect_out" | grep -qi 'no such'; then
    exit 0
  fi
  echo "Failed to inspect screenshot server: $inspect_out" >&2
  exit "$inspect_rc"
fi

existing_id="$inspect_out"

label_rc=0
owner_label="$(docker inspect -f '{{ index .Config.Labels "dev.local.screenshot-server" }}' "$existing_id" 2>&1)" || label_rc=$?
if [ "$label_rc" -ne 0 ]; then
  echo "Failed to inspect screenshot server ownership: $owner_label" >&2
  exit "$label_rc"
fi

if [ "$owner_label" != "$owner" ]; then
  echo "Refusing to stop screenshot server not owned by this checkout: $server_name" >&2
  exit 1
fi

rm_rc=0
docker rm -f "$existing_id" >/dev/null 2>&1 || rm_rc=$?
if [ "$rm_rc" -ne 0 ]; then
  echo "Failed to remove screenshot server: $existing_id" >&2
  exit "$rm_rc"
fi

exit 0
