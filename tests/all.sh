#!/bin/bash
# Every check, side by side. usage: tests/all.sh <shots dir>
cd "$(dirname "$0")/.."; S=${1:-/tmp/swap-shots}; mkdir -p "$S"; L=$S/logs; mkdir -p "$L"; r=0
go() { local n=$1; shift; ("$@" > "$L/$n.txt" 2>&1; echo $? > "$L/$n.rc") & P+=($!); }
(cd docs && exec python3 -m http.server 8133 >/dev/null 2>&1) & srv=$!; trap 'kill $srv 2>/dev/null' EXIT; sleep 1
P=(); go contrast node tests/contrast.cjs http://localhost:8133/; for i in 0 1 2; do go unit$i node tests/unit.mjs $i 3; done; go physics node tests/physics.mjs 38; go agree node tests/agree.mjs 1 30 .6; go pwa node tests/pwa.cjs; go oldsave node tests/oldsave.cjs http://localhost:8133/; wait "${P[@]}"
P=(); go ui bash tests/run-ui.sh "$S"; wait "${P[@]}"
P=(); go shots node tests/shots.cjs http://localhost:8133/; wait "${P[@]}"
P=(); go cups-phone node tests/cups.cjs http://localhost:8133/ 390 844; go cups-desktop node tests/cups.cjs http://localhost:8133/ 1280 850 "$S/cups" dark quick; wait "${P[@]}"
P=(); go leagues-phone node tests/leagues.cjs http://localhost:8133/ 390 844; wait "${P[@]}"
P=(); go leagues-desktop node tests/leagues.cjs http://localhost:8133/ 1280 850 "$S/leagues" dark; wait "${P[@]}"
P=(); go pitch node tests/pitch.cjs http://localhost:8133/; for w in "390 844" "820 1100"; do go "webkit-${w% *}" env NO_PROXY=localhost,127.0.0.1 xvfb-run -a python3 tests/webkit.py http://localhost:8133/ "$S/wk" $w; done; wait "${P[@]}"
for f in "$L"/*.rc; do n=$(basename "$f" .rc); if [ "$(cat "$f")" = 0 ]; then echo "ok   $n"; else echo "FAIL $n"; tail -6 "$L/$n.txt" | cut -c1-300; r=1; fi; done; exit $r
