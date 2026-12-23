#!/bin/bash
# Full playthrough at four sizes at once. "small" opens the single file directly, as a double-click would.
cd "$(dirname "$0")/.."; S=${1:-/tmp/swap-shots}; mkdir -p "$S"; (cd docs && exec python3 -m http.server 8123 >/dev/null 2>&1) & srv=$!; trap 'kill $srv 2>/dev/null' EXIT; sleep 1; pids=()
for s in phone tablet desktop; do node tests/play.cjs $s http://localhost:8123/ "$S/$s" & pids+=($!); node tests/play2.cjs $s http://localhost:8123/ "$S/$s" & pids+=($!); node tests/play3.cjs $s http://localhost:8123/ "$S/$s" & pids+=($!); done; node tests/play.cjs small "file://$PWD/dist/index.html" "$S/small" & pids+=($!); r=0; for p in "${pids[@]}"; do wait $p || r=1; done; exit $r
