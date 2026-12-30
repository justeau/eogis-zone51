"""Makes a light game character from a heavy model, with its colour only (the game computes the light itself).
blender -b --factory-startup -P alleger-personnage.py -- heavy.glb light.glb <faces> <texture size>
"""
import math
import sys

import bmesh
import bpy
from mathutils import Vector
from mathutils.bvhtree import BVHTree

source, target, faces, size = sys.argv[sys.argv.index("--") + 1:]
faces, size = int(faces), int(size)

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=source)
meshes = [o for o in bpy.context.scene.objects if o.type == "MESH"]
bpy.ops.object.select_all(action="DESELECT")
for mesh in meshes:
    mesh.select_set(True)
bpy.context.view_layer.objects.active = meshes[0]
if len(meshes) > 1:
    bpy.ops.object.join()
heavy = bpy.context.view_layer.objects.active
bpy.ops.object.parent_clear(type="CLEAR_KEEP_TRANSFORM")
bpy.ops.object.transform_apply()
print("HEAVY faces", len(heavy.data.polygons), "size", [round(v, 3) for v in heavy.dimensions])

# The light copy: fewer faces, then a new unfolding for its textures.
bpy.ops.object.duplicate()
light = bpy.context.view_layer.objects.active
light.name = "light"
bpy.ops.object.mode_set(mode="EDIT")
bpy.ops.mesh.select_all(action="SELECT")
bpy.ops.mesh.remove_doubles(threshold=0.0002)
bpy.ops.object.mode_set(mode="OBJECT")


def remove_hidden_faces(mesh, directions=48):
    """The AI also builds inner walls. A face is kept when a straight line reaches the outside."""
    shape = bmesh.new()
    shape.from_mesh(mesh)
    tree = BVHTree.FromBMesh(shape)
    golden = math.pi * (3 - math.sqrt(5))
    around = []
    for i in range(directions):
        height = 1 - 2 * (i + 0.5) / directions
        ring = math.sqrt(1 - height * height)
        around.append(Vector((ring * math.cos(golden * i), ring * math.sin(golden * i), height)))
    seen = set()
    for face in shape.faces:
        start = face.calc_center_median() + face.normal * 0.0005
        for way in around:
            if way.dot(face.normal) > 0.1 and tree.ray_cast(start, way)[0] is None:
                seen.add(face)
                break
    # Neighbours of visible faces stay too, so that no small hole appears.
    for _ in range(2):
        seen |= {near for face in seen for edge in face.edges for near in edge.link_faces}
    hidden = [face for face in shape.faces if face not in seen]
    print("HIDDEN faces", len(hidden), "of", len(shape.faces))
    bmesh.ops.delete(shape, geom=hidden, context="FACES")
    shape.to_mesh(mesh)
    shape.free()


remove_hidden_faces(light.data)
reduce = light.modifiers.new("reduce", "DECIMATE")
reduce.ratio = min(1, faces / len(light.data.polygons))
bpy.ops.object.modifier_apply(modifier="reduce")
bpy.ops.object.shade_smooth_by_angle(angle=0.9)
bpy.ops.object.mode_set(mode="EDIT")
bpy.ops.mesh.select_all(action="SELECT")
bpy.ops.uv.smart_project(angle_limit=1.15, island_margin=0.004)
bpy.ops.object.mode_set(mode="OBJECT")
print("LIGHT faces", len(light.data.polygons))

# What the heavy material shows: its colour picture and its roughness/metal picture.
old = heavy.data.materials[0]
nodes, links = old.node_tree.nodes, old.node_tree.links
shader = next(n for n in nodes if n.type == "BSDF_PRINCIPLED")
output = next(n for n in nodes if n.type == "OUTPUT_MATERIAL")


def picture_behind(name):
    """The picture that feeds an input of the shader, even through other nodes."""
    queue = [link.from_node for link in shader.inputs[name].links]
    while queue:
        node = queue.pop(0)
        if node.type == "TEX_IMAGE":
            return node
        queue += [link.from_node for i in node.inputs for link in i.links]
    raise SystemExit("no picture for " + name)


pictures = {"colour": picture_behind("Base Color"), "surface": picture_behind("Roughness")}
glow = nodes.new("ShaderNodeEmission")

new = bpy.data.materials.new("light")
new.use_nodes = True
light.data.materials.clear()
light.data.materials.append(new)
made = {}
for name in ("colour",):
    image = bpy.data.images.new(name, size, size)
    if name != "colour":
        image.colorspace_settings.name = "Non-Color"
    made[name] = new.node_tree.nodes.new("ShaderNodeTexImage")
    made[name].image = image

scene = bpy.context.scene
scene.render.engine = "CYCLES"
scene.cycles.device = "CPU"
scene.cycles.samples = 4
scene.render.bake.use_selected_to_active = True
scene.render.bake.cage_extrusion = max(heavy.dimensions) * 0.015
scene.render.bake.max_ray_distance = max(heavy.dimensions) * 0.04
scene.render.bake.margin = 8
heavy.select_set(True)
light.select_set(True)
bpy.context.view_layer.objects.active = light
for name, node in made.items():
    new.node_tree.nodes.active = node
    if name == "relief":
        links.new(shader.outputs[0], output.inputs["Surface"])
        bpy.ops.object.bake(type="NORMAL")
    else:
        links.new(pictures[name].outputs["Color"], glow.inputs["Color"])
        links.new(glow.outputs[0], output.inputs["Surface"])
        bpy.ops.object.bake(type="EMIT")
    print("BAKED", name)

tree = new.node_tree
principled = next(n for n in tree.nodes if n.type == "BSDF_PRINCIPLED")
tree.links.new(made["colour"].outputs["Color"], principled.inputs["Base Color"])

heavy.select_set(False)
bpy.ops.export_scene.gltf(
    filepath=target, use_selection=True, export_image_format="WEBP", export_image_quality=82)
print("WROTE", target)
