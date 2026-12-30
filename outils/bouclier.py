"""Draws the riot shield as its bearer sees it: hollow towards him, with an open slot. The steel comes from a painting.
blender -b --factory-startup -P outils/bouclier.py -- dessins/3d/tole-1.png out.png
"""
import math
import sys

import bmesh
import bpy
from bpy_extras.object_utils import world_to_camera_view
from mathutils import Vector

steel, out = sys.argv[sys.argv.index("--") + 1:]
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
WIDTH, TOP, BOTTOM, ROUND, WIDE = 0.40, 0.20, -0.62, 0.05, math.radians(56)
RADIUS = WIDTH / 2 / math.sin(WIDE)
SLOT = (0.105, 0.075, 0.125)  # half width, bottom, top


def place(x, z, lift=0.0):
    """From the flat drawing to the bent plate: the edges come towards the viewer (who looks along +y)."""
    angle = x / (WIDTH / 2) * WIDE
    r = RADIUS - lift
    return (r * math.sin(angle), r * math.cos(angle) - RADIUS, z)


def material(name, picture=None, colour=(0.1, 0.1, 0.1, 1), rough=0.5, metal=0.7):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    shader = m.node_tree.nodes["Principled BSDF"]
    shader.inputs["Roughness"].default_value = rough
    shader.inputs["Metallic"].default_value = metal
    shader.inputs["Base Color"].default_value = colour
    if picture:
        tex = m.node_tree.nodes.new("ShaderNodeTexImage")
        tex.image = bpy.data.images.load(picture)
        bright = m.node_tree.nodes.new("ShaderNodeBrightContrast")
        bright.inputs["Bright"].default_value, bright.inputs["Contrast"].default_value = 0.22, 0.2
        bump = m.node_tree.nodes.new("ShaderNodeBump")
        bump.inputs["Strength"].default_value = 0.6
        m.node_tree.links.new(tex.outputs["Color"], bright.inputs["Color"])
        m.node_tree.links.new(bright.outputs["Color"], shader.inputs["Base Color"])
        m.node_tree.links.new(tex.outputs["Color"], bump.inputs["Height"])
        m.node_tree.links.new(bump.outputs["Normal"], shader.inputs["Normal"])
    return m


plate = material("plate", bpy.path.abspath(steel), rough=0.55, metal=0.45)
rim = material("rim", colour=(0.075, 0.078, 0.08, 1), rough=0.42, metal=0.9)
rubber = material("rubber", colour=(0.03, 0.03, 0.03, 1), rough=0.8, metal=0)
holder = bpy.data.objects.new("shield", None)
scene.collection.objects.link(holder)


def add(name, data, mat):
    o = bpy.data.objects.new(name, data)
    data.materials.append(mat)
    scene.collection.objects.link(o)
    o.parent = holder
    return o


# The plate: a fine grid, without the corners and the slot.
mesh = bmesh.new()
uv = mesh.loops.layers.uv.new()
NX, NZ = 160, 320
grid = [[mesh.verts.new(place((i / NX - 0.5) * WIDTH, BOTTOM + (TOP - BOTTOM) * j / NZ)) for i in range(NX + 1)] for j in range(NZ + 1)]
for j in range(NZ):
    for i in range(NX):
        x, z = ((i + 0.5) / NX - 0.5) * WIDTH, BOTTOM + (TOP - BOTTOM) * (j + 0.5) / NZ
        if abs(x) < SLOT[0] and SLOT[1] < z < SLOT[2]:
            continue
        dx, dz = abs(x) - (WIDTH / 2 - ROUND), z - (TOP - ROUND)
        if dx > 0 and dz > 0 and math.hypot(dx, dz) > ROUND:
            continue
        face = mesh.faces.new([grid[j][i], grid[j][i + 1], grid[j + 1][i + 1], grid[j + 1][i]])
        face.smooth = True
        for loop, (a, b) in zip(face.loops, [(i, j), (i + 1, j), (i + 1, j + 1), (i, j + 1)]):
            loop[uv].uv = (0.02 + 0.96 * a / NX, 0.02 + 0.96 * b / NZ)
data = bpy.data.meshes.new("plate")
mesh.to_mesh(data)
thick = add("plate", data, plate).modifiers.new("thick", "SOLIDIFY")
thick.thickness = 0.008


def tube(name, points, radius, mat, closed=True):
    curve = bpy.data.curves.new(name, "CURVE")
    curve.dimensions, curve.bevel_depth, curve.bevel_resolution = "3D", radius, 5
    line = curve.splines.new("POLY")
    line.points.add(len(points) - 1)
    for p, at in zip(line.points, points):
        p.co = (*at, 1)
    line.use_cyclic_u = closed
    line.use_smooth = True
    return add(name, curve, mat)


def outline(half, low, high, corner, lower_corner):
    points = []
    for cx, cz, first, r in ((half, high, 0, corner), (-half, high, 90, corner), (-half, low, 180, lower_corner), (half, low, 270, lower_corner)):
        for k in range(13):
            a = math.radians(first + k * 7.5)
            points.append((cx - math.copysign(r, cx) + r * math.cos(a), (cz - r if cz == high else cz + r) + r * math.sin(a)))
    dense = []
    for (ax, az), (bx, bz) in zip(points, points[1:] + points[:1]):
        n = max(1, int(math.hypot(bx - ax, bz - az) / 0.01))
        dense += [(ax + (bx - ax) * k / n, az + (bz - az) * k / n) for k in range(n)]
    return dense


tube("rim", [place(x, z, 0.002) for x, z in outline(WIDTH / 2, BOTTOM, TOP, ROUND, 0.02)], 0.0085, rim)
tube("slot", [place(x, z, 0.004) for x, z in outline(SLOT[0] + 0.004, SLOT[1] - 0.004, SLOT[2] + 0.004, 0.012, 0.012)], 0.007, rim)
bolts = [(s * x, z) for s in (-1, 1) for x, z in ((0.178, 0.10), (0.178, -0.06), (0.178, -0.22), (0.125, 0.055), (0.125, 0.145))] + [(0, 0.147), (0, 0.053)]
for n, (x, z) in enumerate(bolts):
    bpy.ops.mesh.primitive_uv_sphere_add(radius=0.0055, location=place(x, z, 0.004))
    o = bpy.context.object
    o.data.materials.append(rim)
    o.parent = holder
    bpy.ops.object.shade_smooth()
# Two feet carry the bar that the hand holds (the bar and the arm are painted, and added afterwards).
FEET = [(x * 0.92, -0.075, -0.112) for x in (-0.115, 0.115)]
for x, _, _ in FEET:
    tube("foot", [place(x / 0.92, -0.112, 0.0), (x, -0.080, -0.112)], 0.0095, rim, closed=False)

holder.location = (-0.335, 0.70, -0.06)
holder.rotation_euler = (math.radians(-3), math.radians(-2.5), math.radians(14))

camera = bpy.data.objects.new("eye", bpy.data.cameras.new("eye"))
scene.collection.objects.link(camera)
camera.rotation_euler = (math.radians(90), 0, 0)
camera.data.sensor_fit, camera.data.angle, camera.data.clip_start = "VERTICAL", math.radians(60), 0.01
scene.camera = camera
for at, power, size, colour in (((0.35, 0.05, 0.9), 34, 0.5, (0.85, 0.95, 1)), ((-0.8, -0.3, 0.4), 16, 0.6, (1, 0.9, 0.75)), ((0.5, 1.3, 0.6), 9, 0.4, (0.8, 0.95, 1))):
    lamp = bpy.data.objects.new("lamp", bpy.data.lights.new("lamp", "AREA"))
    lamp.data.energy, lamp.data.size, lamp.data.color = power, size, colour
    lamp.location = at
    lamp.rotation_euler = (holder.location - lamp.location).to_track_quat("-Z", "Y").to_euler()
    scene.collection.objects.link(lamp)
scene.world = bpy.data.worlds.new("w")
scene.world.use_nodes = True
scene.world.node_tree.nodes["Background"].inputs[0].default_value = (0.35, 0.42, 0.45, 1)
scene.world.node_tree.nodes["Background"].inputs[1].default_value = 0.9
scene.render.engine, scene.cycles.samples, scene.cycles.use_denoising = "CYCLES", 48, True
scene.render.film_transparent = True
scene.render.resolution_x, scene.render.resolution_y = 1024, 768
scene.view_settings.view_transform = "Standard"
scene.render.filepath = bpy.path.abspath(out)
bpy.ops.render.render(write_still=True)
# Where the bar goes in the picture.
bpy.context.view_layer.update()
for foot in FEET:
    p = world_to_camera_view(scene, camera, holder.matrix_world @ Vector(foot))
    print("BAR", round(p.x * 1024), round((1 - p.y) * 768))
