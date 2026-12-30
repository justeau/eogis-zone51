#!/bin/sh
# Paintings of full figures to light 3D characters: outils/personnages.sh <key> […]
cd "$(dirname "$0")/.." || exit 1
P=$PWD; mkdir -p art/modeles
for k in "$@"; do
  while pgrep -f "^node outils/peindre-decor" > /dev/null; do sleep 3; done # one work at a time on the graphics card
  [ -f "$P/dessins/3d/$k-lourd.glb" ] || ../ia-3d/convertir.sh "$P/dessins/3d/p_$k-1.png" "$P/dessins/3d/$k-lourd.glb" 512 > "dessins/3d/$k.log" 2>&1 || { echo "FAILED $k"; continue; }
  ../ia-3d/programme/blender/blender -b --factory-startup -P outils/alleger-personnage.py -- "$P/dessins/3d/$k-lourd.glb" "$P/art/modeles/$k.glb" ${FACES:-4000} ${SIZE:-512} 2>&1 | grep -E 'HEAVY|LIGHT|WROTE|Error|Traceback'
done
