#!/bin/sh
# Prepares the chosen paintings for the game. Needs ImageMagick.
cd "$(dirname "$0")/.." || exit 1
D=dessins/3d
T=$(mktemp -d)
token() { # painting, name in the game, white level (the squad is painted darker than the guards)
  convert "$1" -crop 596x596+106+48 +repage -level "0%,${3:-62%}" -resize 176x176 -quality 82 "art/$2.webp"
}
# High up in the base the copies are poor: their skin has no colour. Skin is orange but never vivid.
stone() { convert "$1" -resize 50% -fx "(hue<0.125||hue>0.95)&&saturation<${3:-0.75}&&!(u.g>0.75*u.r&&u.b<0.45*u.r)?intensity*0.88:u" "$2"; }
for c in garde-2 3d/chercheuse-1; do
  [ -f "dessins/$c.png" ] || continue
  n=$(basename $c | sed 's/-.*//'); stone "dessins/$c.png" "$T/$n.png"; convert "$T/$n.png" -resize 200% "$T/$n.png"
done
token "$T/garde.png" garde2 95%
[ -f "$T/chercheuse.png" ] && token "$T/chercheuse.png" chercheuse 95%
# The technician's face comes from the full figure, whose skin was greyed by hand.
convert $D/p_technicien-1.png -crop 330x330+235+22 +repage -resize 176x176 -quality 84 art/technicien.webp
convert "$T/garde.png" -resize 480x640 -quality 82 art/copie.webp
token dessins/chef-2.png chef; token dessins/fusilier1-1.png fusilier1; token dessins/fusilier2-1.png fusilier2
token dessins/flammes-2.png flammes; token dessins/bouclier-1.png bouclier
convert dessins/garde-2.png -resize 480x640 -quality 82 art/dossier.webp

# The head of a full figure, found from its outline: a token, and a closer look down to the belt.
head_of() { # name in the game, painting, how much of the height the head takes
  [ -f "$D/$2" ] || return
  set -- "$1" "$D/$2" "$3" $(convert "$D/$2" -fuzz 9% -trim -format '%w %h %X %Y' info: | tr -d +)
  size=$(($5 * $3 / 100)); top=$(($7 - size / 9)); [ $top -lt 0 ] && top=0
  middle=$(convert "$2" -crop "768x$((size * 2 / 3))+0+$top" +repage -fuzz 9% -trim -format '%w %X' info: | tr -d + | awk '{print int($2 + $1 / 2)}')
  convert "$2" -crop "${size}x$size+$((middle - size / 2))+$top" +repage -resize 176x176! -quality 84 "art/$1.webp"
  tall=$(($5 * 52 / 100)); wide=$((tall * 3 / 4))
  [ "$4" ] && convert "$2" -crop "${wide}x$tall+$((middle - wide / 2))+$top" +repage -resize 330x440! -quality 82 "art/pres_$1.webp"
}
for p in novak haddad ferrer whitlock silva aronsen petrov releve; do head_of $p p_$p-1.png 21; done
for p in chef fusilier1 fusilier2 flammes bouclier; do cp "art/$p.webp" "$T/$p.webp"; head_of $p p_$p-1.png 21; mv "$T/$p.webp" "art/$p.webp"; done
head_of chien p_chien-1.png 44; head_of grimpeur p_grimpeur-1.png 21; head_of masse p_masse-1.png 30; head_of muet p_muet-1.png 24
head_of mannequin p_mannequin-1.png 22; head_of origine2 p_origine2-1.png 24
for p in gardien docteure mecano; do head_of $p p_$p-1.png 21; done
rm -f art/pres_chien.webp art/pres_grimpeur.webp art/pres_masse.webp art/pres_muet.webp art/pres_mannequin.webp art/pres_origine2.webp art/pres_gardien.webp art/pres_docteure.webp art/pres_mecano.webp

big() { [ -f "$D/$1-1.png" ] && convert "$D/$1-1.png" -resize "$2" -quality 78 "art/$1.webp"; }
wall() { [ -f "$D/$1-1.png" ] || return; convert "$D/$1-1.png" -crop "$2" +repage -resize "$3!" -quality 80 "art/$1.webp"; }
wall mur 768x718+0+0 512x512
wall hall 960x660+32+40 640x480
wall vestiaire 1024x716+0+40 640x480
wall poste 1024x768+0+0 640x480
wall ascenseur 700x768+34+0 512x512
wall porte 712x716+28+20 512x512
wall portebadge 768x768+0+0 512x512

# Floors 3 to 20
for w in chenil serveurs froid dortoir plans commandement ville wagon; do wall $w 1024x768+0+0 640x480; done
wall serre 1024x768+0+0 640x480
for w in mur2 mur3 mur4 forage origine racines planches; do wall $w 768x768+0+0 512x512; done
wall bureaux 1024x768+0+0 640x480
wall archives 1024x768+0+0 640x480
wall direction 1024x768+0+0 640x480
convert $D/escalier-2.png -resize 512x512! -quality 80 art/escalier.webp
convert $D/eboulement-2.png -resize 512x512! -quality 80 art/eboulement.webp

# The painter gives floors and ceilings a perspective: single tiles are cut out and laid flat again.
lay() { # painting, crops…  -> 4 x 4 tiles with dark joints
  name=$1; joint=$2; shift 2; n=0
  for crop in "$@"; do convert "$D/$name-1.png" -crop "$crop" +repage -resize 124x124! -bordercolor "$joint" -border 2 "$T/$n.png"; n=$((n + 1)); done
  list=""
  for i in 0 1 2 3 1 3 0 2 2 0 3 1 3 2 1 0; do
    k=$((i % n)); turn=$(( (${#list} * 7 % 4) * 90 )); shade=$((90 + ${#list} * 13 % 17))
    convert "$T/$k.png" -rotate $turn -modulate $shade "$T/$name-${#list}.png"; list="$list $T/$name-${#list}.png"
  done
  montage $list -tile 4x4 -geometry 128x128+0+0 -depth 8 "$T/$name.png"
}
dirt() { convert "$T/$1.png" \( -size 512x512 plasma:grey40-grey95 -colorspace Gray -blur 0x5 -level 0%,85% \) -compose Multiply -composite -quality 80 "art/$1.webp"; }
lay sol '#3c4744' 78x72+222+128 74x76+310+300 84x72+300+400 80x76+470+210
lay plafond '#4a4a46' 176x170+276+136 170x120+276+8 150x150+490+10 170x150+100+10
dirt sol; dirt plafond
for f in sol2 sol3; do convert "$D/$f-1.png" -resize 512x512! -quality 80 "art/$f.webp"; done


for n in $(seq 3 20); do big scene$n 720x540; done
big fin1 900x675; big fin2 900x675; big fin3 900x675
big titre 1344x768; big gagne 900x675; big perdu 900x675; big gagne2 900x675

# Gear seen by the soldier: the green goes away.
gear() {
  [ -f "$D/$1-1.png" ] || return
  convert "$D/$1-1.png" -alpha set -channel A -fx "g-max(r,b)>0.13?0:(g-max(r,b)>0.05?1-(g-max(r,b)-0.05)/0.08:1)" +channel \
    -channel G -fx "min(g,max(r,b)*1.04)" +channel -resize 800x600 -quality 84 "art/$1.webp"
}
# The shield seen by its bearer: the plate is a 3D drawing (its hollow side has to be right), with the worn steel of a
# painting; the arm and the baton are painted.
cut_out() { convert "$1" -alpha set -channel A -fx "g-max(r,b)>0.13?0:(g-max(r,b)>0.05?1-(g-max(r,b)-0.05)/0.08:1)" +channel -channel G -fx "min(g,max(r,b)*1.04)" +channel "$2"; }
if [ -f "$D/m_bras-2.png" ]; then
  convert "$D/m_bouclier-0.png" -crop 190x360+170+300 +repage -modulate 100,25 -resize 768x1455! "$T/steel.png"
  ../ia-3d/programme/blender/blender -b --factory-startup -P outils/bouclier.py -- "$T/steel.png" "$T/plate.png" > /dev/null 2>&1
  cut_out "$D/m_bras-2.png" "$T/arm0.png"; cut_out "$D/m_bouclier-2.png" "$T/baton0.png"
  convert "$T/arm0.png" -virtual-pixel transparent -background none -set option:distort:viewport 1024x768+0+0 -distort SRT '384,344 0.5 -5.8 175,563' +repage "$T/arm.png"
  convert -size 1024x768 xc:none \( "$T/baton0.png" -crop 384x768+640+0 +repage \) -geometry +640+0 -composite "$T/baton.png"
  # The shadow of the arm stays on the plate.
  convert "$T/arm.png" -alpha extract -blur 0x10 -roll -14+16 \( "$T/plate.png" -alpha extract \) -compose Multiply -composite -evaluate Multiply 0.75 "$T/dark.png"
  convert "$T/plate.png" \( -size 1024x768 xc:black "$T/dark.png" -alpha off -compose CopyOpacity -composite \) -compose Over -composite "$T/arm.png" -composite "$T/baton.png" -composite -resize 800x600 -quality 84 art/m_bouclier.webp
fi
gear m_fusil; gear m_flammes
rm -r "$T"
du -ch art/*.webp | tail -1
