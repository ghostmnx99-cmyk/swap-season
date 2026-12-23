#!/bin/bash
# Makes contact sheets from the clips. usage: tests/sheet.sh <dir>
S=$1; rm -rf $S; mkdir -p $S; (cd docs && exec python3 -m http.server 8126 >/dev/null 2>&1) & SV=$!; sleep 1; timeout 100 node tests/clips.cjs http://localhost:8126/ $S; kill $SV
python3 -c "
from PIL import Image;import glob,re
f=sorted(glob.glob('$S/clip-*.png'));ks=sorted({re.sub(r'-\d.png','',x) for x in f});W,H=330,248
for part in range(2):
  k2=ks[part::2];o=Image.new('RGB',(W*7,(H+4)*len(k2)))
  for r,k in enumerate(k2):
    for c in range(7): o.paste(Image.open(f'{k}-{c}.png').convert('RGB').resize((W-4,H)),(c*W,r*(H+4)))
  o.save(f'$S/sheet{part}.png'); print(k2)"
