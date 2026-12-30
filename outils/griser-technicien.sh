#!/bin/sh
# The painter gave the technician a living skin: face, neck and hands lose their colour like the other copies.
cd "$(dirname "$0")/../dessins/3d" || exit 1
convert p_technicien-avant.png \( +clone -colorspace Gray -evaluate multiply 0.86 \) \
  \( p_technicien-avant.png -fx "(r-b)>0.06?1:0" \( -size 768x1024 xc:black -fill white -draw "rectangle 320,20 480,160" -draw "polygon 345,158 458,158 428,200 402,236 376,200" -draw "rectangle 220,535 300,640" -draw "rectangle 510,535 590,640" \) \
  -compose Multiply -composite -morphology Close Disk:9 -blur 0x1.5 \) -compose Over -composite p_technicien-1.png
