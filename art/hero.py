"""README animation: the first lesson, rendered with Cycles.

    python art/hero.py still out.png     one test frame
    python art/hero.py frames out_dir    every unique frame, plus timing.json
"""
import json
import math
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
import bpy
from mathutils import Vector

import chess_set
import scene

W, H, SAMPLES = 1000, 600, 28
# after 1. e4 e5 2. Nf3 Nc6 3. Bc4 Nd4
POSITION = """r . b q k b n r
p p p p . p p p
. . . . . . . .
. . . . p . . .
. . B n P . . .
. . . . . N . .
P P P P . P P P
R N B Q K . . R"""
CORAL, AQUA = (1.0, .10, .045), (.03, .55, .60)


def setup(samples=SAMPLES, w=W, h=H):
    scene.reset()
    M = scene.materials()
    scene.board(M)
    scene.lights()
    P = {}
    shapes = chess_set.build_set(96)
    for r, row in enumerate(POSITION.splitlines()):
        for f, ch in enumerate(row.split()):
            if ch == ".":
                continue
            name = scene.FILES[f] + str(8 - r)
            src = shapes[ch.lower()]
            color = "w" if ch.isupper() else "b"
            me = bpy.data.meshes.get(ch + "_mesh")
            if not me:
                me = src.data.copy()
                me.name = ch + "_mesh"
                me.materials.clear()
                me.materials.append(M[color])
            o = bpy.data.objects.new(name, me)
            o.location = scene.sq(name)
            o.rotation_euler.z = math.pi if color == "b" else 0
            if ch.lower() == "n":
                o.rotation_euler.z += math.radians(-38 if color == "w" else 38)
            bpy.context.scene.collection.objects.link(o)
            P[name] = o
    for o in shapes.values():
        bpy.data.objects.remove(o)
    scene.camera((1.5, -13.4, 11.6), (.28, -.42, .1), 46, fstop=1.8, focus=(0, .2, .4))
    scene.cycles(w, h, samples)
    marks = {
        "e5": outline("e5", CORAL), "g2": outline("g2", CORAL),
        "ray_e5": arrow("g5", "e5", CORAL), "ray_g2": arrow("g5", "g2", CORAL),
        "g1": outline("g1", AQUA), "f1": outline("f1", AQUA)}
    for m in marks.values():
        m.hide_render = True
    return P, marks


def outline(name, color):
    c = scene.sq(name)
    parts = []
    for s in (-1, 1):
        parts += [chess_set.box((.96, .055, .012), (0, s * .452, .008)), chess_set.box((.055, .85, .012), (s * .452, 0, .008))]
    o = chess_set.join(parts, "outline")
    o.location = c
    o.data.materials.append(scene.glow("g", color, 2.6))
    return o


def arrow(a, b, color):
    a, b = scene.sq(a), scene.sq(b)
    d = (b - a).normalized()
    n = Vector((-d.y, d.x, 0))
    s, e = a + d * .46, b - d * (.95 if abs(d.x) < .1 else .50)
    neck = e - d * .26
    z = Vector((0, 0, .016))
    pts = [s + n * .045, neck + n * .045, neck + n * .15, e, neck - n * .15, neck - n * .045, s - n * .045]
    me = bpy.data.meshes.new("arrow")
    me.from_pydata([p + z for p in pts], [], [[1, 0, 6, 5], [2, 1, 5, 4, 3]])
    o = bpy.data.objects.new("arrow", me)
    o.data.materials.append(scene.glow("g", color, 2.6))
    bpy.context.scene.collection.objects.link(o)
    return o


def ease(t):
    return t * t * (3 - 2 * t)


def slide(o, a, b, t, lift):
    a, b = scene.sq(a) if isinstance(a, str) else a, scene.sq(b) if isinstance(b, str) else b
    k = ease(t)
    o.location = a.lerp(b, k) + Vector((0, 0, lift * math.sin(math.pi * k)))


OFF = Vector((5.45, .5, -.19))   # the captured pawn rests beside the board


def take(P, t):
    slide(P["f3"], "f3", "e5", t, 1.25)
    slide(P["e5"], "e5", OFF, min(1, t * 1.15), 1.9)


def queen(P, t):
    slide(P["d8"], "d8", "g5", t, 0.0)


def castle(P, t):
    slide(P["e1"], "e1", "g1", min(1, t / .55), .12)
    slide(P["h1"], "h1", "f1", max(0, (t - .42) / .58), 2.1)


def show(marks, *names):
    for k, m in marks.items():
        m.hide_render = k not in names


def timeline(P, marks):
    """Yields (key, seconds, caption)."""
    ask = "“Can I take the pawn on e5?”"
    yield "start", 1.7, ask
    for i in range(1, 7):
        take(P, i / 6)
        yield f"take{i}", .08, ask
    yield None, .7, "“You can. Watch Black's queen.”"
    for i in range(1, 6):
        queen(P, i / 5)
        yield f"queen{i}", .08, "“You can. Watch Black's queen.”"
    yield None, .6, "“From g5 she attacks two pieces.”"
    show(marks, "e5", "ray_e5")
    yield "hit1", .8, "“Your knight on e5…”"
    show(marks, "e5", "ray_e5", "g2", "ray_g2")
    yield "hit2", 1.2, "“Your knight on e5… and your pawn on g2.”"
    wait = "“Wait. What if I castle instead?”"
    show(marks)
    yield "clear", .55, wait
    for i in range(1, 6):
        queen(P, 1 - i / 5)
        take(P, 1 - i / 5)
        yield f"back{i}", .08, wait
    yield "same:start", .7, wait
    for i in range(1, 9):
        castle(P, i / 8)
        yield f"castle{i}", .08, wait
    show(marks, "g1", "f1")
    yield "safe", 2.4, "“Good idea. The king is safer, and g2 now has a defender.”"
    show(marks)


def main():
    mode, out = sys.argv[1], Path(sys.argv[2])
    if mode == "still":
        P, marks = setup()
        take(P, 1)
        queen(P, 1)
        show(marks, "e5", "g2", "ray_e5", "ray_g2")
        return scene.render(out.resolve())
    out.mkdir(parents=True, exist_ok=True)
    P, marks = setup()
    log, last = [], None
    for key, sec, cap in timeline(P, marks):
        if key and key.startswith("same:"):
            last = key[5:]
        elif key:
            last = key
            f = (out / f"{key}.png").resolve()
            if not f.exists():
                scene.render(f)
        log.append([last, sec, cap])
    (out / "timing.json").write_text(json.dumps(log, ensure_ascii=False))


if __name__ == "__main__":
    main()
