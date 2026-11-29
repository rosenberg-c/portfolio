#!/usr/bin/env bash
# Start the static screenshot server with ownership-safe lifecycle handling.
set -u

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

vp_bin="${VP:-vp}"
server_name="${SCREENSHOT_SERVER:-local_screenshot-server}"
owner="$ROOT"

container_id=""
cleanup_fallback=0

cleanup_partial() {
  local inspect_rc=0 inspect_out partial_id label_rc=0 owner_label

  if [ -n "$container_id" ]; then
    docker rm -f "$container_id" >/dev/null 2>&1 || true
    container_id=""
    cleanup_fallback=0
    return 0
  fi
  if [ "$cleanup_fallback" -ne 1 ]; then
    return 0
  fi
  cleanup_fallback=0

  inspect_out="$(docker inspect -f '{{.Id}}' "$server_name" 2>&1)" || inspect_rc=$?
  if [ "$inspect_rc" -eq 0 ]; then
    partial_id="$inspect_out"
    owner_label="$(docker inspect -f '{{ index .Config.Labels "dev.local.screenshot-server" }}' "$partial_id" 2>&1)" || label_rc=$?
    if [ "$label_rc" -eq 0 ] && [ "$owner_label" = "$owner" ]; then
      docker rm -f "$partial_id" >/dev/null 2>&1 || true
    fi
  fi
  return 0
}

trap 'cleanup_partial; exit 130' INT
trap 'cleanup_partial; exit 143' TERM
trap 'cleanup_partial' EXIT

"$vp_bin" run build || exit $?

inspect_rc=0
inspect_out="$(docker inspect -f '{{.Id}}' "$server_name" 2>&1)" || inspect_rc=$?
if [ "$inspect_rc" -eq 0 ]; then
  existing_id="$inspect_out"
  label_rc=0
  owner_label="$(docker inspect -f '{{ index .Config.Labels "dev.local.screenshot-server" }}' "$existing_id" 2>&1)" || label_rc=$?
  if [ "$label_rc" -ne 0 ]; then
    echo "Failed to inspect screenshot server ownership: $owner_label" >&2
    exit "$label_rc"
  fi
  if [ "$owner_label" != "$owner" ]; then
    echo "Refusing to reuse or remove screenshot server not owned by this checkout: $server_name" >&2
    exit 1
  fi
  rm_rc=0
  docker rm -f "$existing_id" >/dev/null 2>&1 || rm_rc=$?
  if [ "$rm_rc" -ne 0 ]; then
    echo "Failed to remove stale screenshot server: $existing_id" >&2
    exit "$rm_rc"
  fi
elif printf '%s' "$inspect_out" | grep -qi 'no such'; then
  :
else
  echo "Failed to inspect screenshot server: $inspect_out" >&2
  exit "$inspect_rc"
fi

cleanup_fallback=1
run_rc=0
run_out="$(docker run -d --name "$server_name" \
  --label "dev.local.screenshot-server=$owner" \
  -p 5199:80 -v "$ROOT/dist:/usr/share/nginx/html:ro" nginx:alpine 2>&1)" || run_rc=$?
if [ "$run_rc" -ne 0 ]; then
  echo "Failed to start screenshot server: $run_out" >&2
  exit "$run_rc"
fi
container_id="$(printf '%s\n' "$run_out" | tail -n 1)"
cleanup_fallback=0

health_rc=0
curl --fail --silent --show-error --retry 10 \
  --retry-connrefused \
  --retry-all-errors \
  --retry-delay 1 http://localhost:5199/ -o /dev/null || health_rc=$?
if [ "$health_rc" -ne 0 ]; then
  echo "Screenshot server failed health check" >&2
  rm_rc=0
  docker rm -f "$container_id" >/dev/null 2>&1 || rm_rc=$?
  container_id=""
  if [ "$rm_rc" -ne 0 ]; then
    echo "Failed to remove unhealthy screenshot server" >&2
  fi
  exit "$health_rc"
fi

container_id=""
trap - INT TERM EXIT
exit 0
