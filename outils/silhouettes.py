"""Cuts the full figures out of their flat grey background, right to the edges of the body.
The game projects these pictures on the front of the 3D characters. Run by Blender, whose Python has numpy:
blender -b --factory-startup -P outils/silhouettes.py
"""
import glob
import os
import subprocess

import bpy
import numpy as np

root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
os.makedirs(f"{root}/art/devants", exist_ok=True)
HAS_EARS = ["chien"]  # the wall is seen between them
CLEAR_COLOURS = ["mannequin", "chien"]  # nothing grey on them: the background can be found more freely
for path in sorted(glob.glob(f"{root}/dessins/3d/p_*-1.png")):
    name = os.path.basename(path)[2:-6]
    # When a skin was greyed by hand, the edges are easier to find on the painting from before.
    before = path.replace("-1.png", "-avant.png")
    picture = bpy.data.images.load(before if os.path.exists(before) else path)
    w, h = picture.size
    rgb = np.array(picture.pixels[:]).reshape(h, w, 4)[::-1, :, :3]
    # The background of each line runs smoothly from its left margin to its right margin.
    left, right = rgb[:, 8:40].mean(axis=1), rgb[:, -40:-8].mean(axis=1)
    across = np.linspace(0, 1, w)[None, :, None]
    ground = left[:, None] * (1 - across) + right[:, None] * across
    away = np.abs(rgb - ground).max(axis=2)
    body = away > 0.13
    # Down there the soft shadow of the feet is not the body: only clearly dark or coloured points count.
    low = int(h * 0.8)
    colour = rgb.max(axis=2) - rgb.min(axis=2)
    body[low:] = (rgb[low:].max(axis=2) < 0.42) | (colour[low:] > 0.12)
    lines = np.where(body.sum(axis=1) > 6)[0]
    columns = np.where(body.sum(axis=0) > 6)[0]
    top, bottom, x0, x1 = lines[0], lines[-1], columns[0], columns[-1]
    print(name, "box", x0, top, x1, bottom, "wide/high %.3f" % ((x1 - x0) / (bottom - top)))
    # Everything reached from the outside without crossing the body becomes transparent, with a small margin.
    plain = away < (0.12 if name in CLEAR_COLOURS else 0.05)
    plain[low:] = ~body[low:]
    outside = np.zeros_like(plain)
    outside[:, :4] = outside[:, -4:] = outside[:4] = True
    while True:
        grown = outside.copy()
        for _ in range(12):
            grown[1:] |= grown[:-1]
            grown[:-1] |= grown[1:]
            grown[:, 1:] |= grown[:, :-1]
            grown[:, :-1] |= grown[:, 1:]
            grown &= plain | outside
        if (grown == outside).all():
            break
        outside = grown
    for _ in range(3):
        outside[1:] |= outside[:-1].copy()
        outside[:-1] |= outside[1:].copy()
        outside[:, 1:] |= outside[:, :-1].copy()
        outside[:, :-1] |= outside[:, 1:].copy()
    # A grey head on a grey wall: up there, everything between the two edges is the body.
    for y in range(top, top + int((bottom - top) * 0.22)):
        found = np.where(away[y] > 0.08)[0]
        if len(found) and name not in HAS_EARS:
            outside[y, found[0] + 3:found[-1] - 2] = False
    mask = bpy.data.images.new(name, w, h)
    tone = np.repeat(np.where(outside, 0.0, 1.0)[::-1, :, None], 4, axis=2)
    tone[:, :, 3] = 1
    mask.pixels = tone.ravel()
    mask.filepath_raw, mask.file_format = f"/tmp/mask-{name}.png", "PNG"
    mask.save()
    box = f"{x1 - x0 + 1}x{bottom - top + 1}+{x0}+{top}"
    subprocess.run(["convert", path, f"/tmp/mask-{name}.png", "-alpha", "off", "-compose", "CopyOpacity", "-composite", "-crop", box, "+repage", "-resize", "384x768!", "-quality", "82", f"{root}/art/devants/{name}.webp"], check=True)
