#!/usr/bin/env bash
# Export Inkscape pages as standalone SVGs under src/assets.
# INKSCAPE_IMAGE overrides the Docker image built from .inkscape.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
IMAGE="${INKSCAPE_IMAGE:-portfolio-inkscape:1.4.2}"

cd "$ROOT"
[ -d assets ] || { echo 'inkscape-render: assets directory not found' >&2; exit 1; }
[ ! -L src ] && [ ! -L src/assets ] || { echo 'inkscape-render: output directory must not be a symlink' >&2; exit 1; }

if [ ! -f assets/city/pixel-skyline.svg ]; then
  exit 0
fi

docker build -t "$IMAGE" .inkscape

page=0
for layer in day night; do
  page=$((page + 1))
  out="src/assets/city/pixel-skyline-${layer}.svg"
  mkdir -p "$(dirname "$out")"
  [ "$(cd "$(dirname "$out")" && pwd -P)" = "$ROOT/$(dirname "$out")" ] && [ ! -L "$out" ] || {
    echo "inkscape-render: refusing symlinked output: $out" >&2; exit 1;
  }
  echo "inkscape-render: assets/city/pixel-skyline.svg -> $out (page $page)"
  docker run --rm -u "$(id -u):$(id -g)" \
    -e HOME=/tmp -v "$ROOT:/work" "$IMAGE" "assets/city/pixel-skyline.svg" \
    --export-page="$page" --export-type=svg --export-plain-svg \
    --export-filename="$out"
done