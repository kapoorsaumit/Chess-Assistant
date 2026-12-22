"""Renders one small picture per piece and the 3D set: python art/export.py assets/pieces"""
import math
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "art"))
import bpy

import chess_set
import scene

# side-on pictures for the flat board, all at one scale
scene.reset()
M = scene.materials()
shapes = chess_set.build_set(96)
scene.area((-4, -5, 6), (0, 0, .8), 3, 420, (1, .95, .88))
scene.area((5, 3, 4), (0, 0, .8), 2, 380, (.85, .92, 1))
w = bpy.data.worlds.new("w")
bpy.context.scene.world = w
w.use_nodes = True
next(n for n in w.node_tree.nodes if n.type == "BACKGROUND").inputs[0].default_value = (.55, .55, .6, 1)
cam = scene.camera((0, -10, 2.6), (0, 0, .88), 50)
cam.data.type, cam.data.ortho_scale = "ORTHO", 2.05
scene.cycles(224, 224, 48, transparent=True)
out = Path(sys.argv[1])
out.mkdir(parents=True, exist_ok=True)
for o in shapes.values():
    o.hide_render = True
for k, o in shapes.items():
    o.hide_render = False
    if k == "n":
        o.rotation_euler.z = math.radians(62)
    for c in "wb":
        o.data.materials.clear()
        o.data.materials.append(M[c])
        scene.render((out / f"{c}{k}.png").resolve())
    o.hide_render = True

# the same shapes, lighter, for the 3D board
scene.reset()
for k, o in chess_set.build_set(36).items():
    o.name = o.data.name = k
bpy.ops.export_scene.gltf(filepath=str(ROOT / "assets/pieces.glb"), export_format="GLB", export_yup=True,
                          export_materials="NONE", export_texcoords=False)
