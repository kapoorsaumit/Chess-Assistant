"""Exports each piece as an STL that GitHub shows as a 3D model: python art/models.py docs/models"""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
import bpy
from mathutils import Matrix

import chess_set
import scene

NAMES = dict(p="pawn", r="rook", n="knight", b="bishop", q="queen", k="king")
out = Path(sys.argv[1]).resolve()
out.mkdir(parents=True, exist_ok=True)
scene.reset()
for key, o in chess_set.build_set(40).items():
    o.data.transform(Matrix.Scale(55, 4))  # one square is 55 mm
    bpy.ops.object.select_all(action="DESELECT")
    o.select_set(True)
    bpy.ops.wm.stl_export(filepath=str(out / f"{NAMES[key]}.stl"), export_selected_objects=True)
