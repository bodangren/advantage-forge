"""T5 shared-camera render: identical camera + lights for both arms.

Renders front, three-quarter, side, back of one GLB with a fixed studio setup
(orthographic-ish long lens, key + fill + rim, warm backdrop), matching the
framing rule of the forge sheets: fit the object with margin, same angles.

Run: blender --background --python t5-render.py -- <in-glb> <out-dir>
Writes <out-dir>/front.png, three-quarter.png, side.png, back.png (512px).
A separate tiling step stacks the 4 views + mockup into the judge card.
"""

import math
import sys

import bpy
from mathutils import Vector

IN_GLB, OUT_DIR = sys.argv[sys.argv.index("--") + 1 :][:2]

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=IN_GLB)

# frame the object
mins = [1e9] * 3
maxs = [-1e9] * 3
for o in bpy.context.scene.objects:
    if o.type != "MESH":
        continue
    for c in o.bound_box:
        w = o.matrix_world @ Vector(c)
        for i in range(3):
            mins[i] = min(mins[i], w[i])
            maxs[i] = max(maxs[i], w[i])
cx, cy, cz = [(a + b) / 2 for a, b in zip(mins, maxs)]
size = max(maxs[0] - mins[0], maxs[1] - mins[1], maxs[2] - mins[2])
dist = size * 3.2 + 0.4

scene = bpy.context.scene
scene.render.engine = "BLENDER_EEVEE"
scene.render.resolution_x = 512
scene.render.resolution_y = 512
scene.render.film_transparent = False
world = bpy.data.worlds.get("World") or bpy.data.worlds.new("World")
world.use_nodes = True
scene.world = world
bg = world.node_tree.nodes["Background"]
bg.inputs["Color"].default_value = (0.93, 0.87, 0.75, 1.0)
bg.inputs["Strength"].default_value = 1.0

cam_data = bpy.data.cameras.new("BTCam")
cam_data.type = "PERSP"
cam_data.lens = 85
cam = bpy.data.objects.new("BTCam", cam_data)
scene.collection.objects.link(cam)
scene.camera = cam

sun = bpy.data.objects.new("Key", bpy.data.lights.new("Key", "SUN"))
sun.data.energy = 3.0
sun.rotation_euler = (math.radians(50), 0, math.radians(35))
scene.collection.objects.link(sun)
fill = bpy.data.objects.new("Fill", bpy.data.lights.new("Fill", "SUN"))
fill.data.energy = 0.9
fill.rotation_euler = (math.radians(60), 0, math.radians(-120))
scene.collection.objects.link(fill)

VIEWS = {
    "front": (0.0, -1.0),
    "three-quarter": (0.65, -0.75),
    "side": (1.0, 0.0),
    "back": (0.0, 1.0),
}
for name, (dx, dy) in VIEWS.items():
    n = math.hypot(dx, dy)
    dx, dy = dx / n, dy / n
    cam.location = (cx + dx * dist, cy + dy * dist, cz + dist * 0.32)
    d = (Vector((cx, cy, cz)) - cam.location).normalized()
    cam.rotation_euler = d.to_track_quat("-Z", "Y").to_euler()
    scene.render.filepath = f"{OUT_DIR}/{name}.png"
    bpy.ops.render.render(write_still=True)

print(f"T5-RENDER-OK dir={OUT_DIR}")
