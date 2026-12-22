"""README artwork, rendered with Cycles.

    python art/showcase.py still out.png        one title frame
    python art/showcase.py title out_dir        title sweep (plays forwards, then back)
    python art/showcase.py cards out_dir        one picture per feature
"""
import math
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
import bpy
from mathutils import Vector

import chess_set
import hero
import scene

FONT = "/usr/share/fonts/truetype/google-fonts/Lora-Italic-Variable.ttf"
CASTLED = """r . b q k b n r
p p p p . p p p
. . . . . . . .
. . . . p . . .
. . B n P . . .
. . . . . N . .
P P P P . P P P
R N B Q . R K ."""
CORAL, AQUA, GOLD = (1.0, .10, .045), (.03, .55, .60), (1.0, .55, .08)
FRAMES = 28


def metal(name, color, rough):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = next(n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
    b.inputs["Base Color"].default_value = (*color, 1)
    b.inputs["Metallic"].default_value, b.inputs["Roughness"].default_value = 1, rough
    return m


def text(body, size, loc, mat, rot=(math.pi / 2, 0, 0), depth=.12):
    c = bpy.data.curves.new("title", "FONT")
    if Path(FONT).exists():
        c.font = bpy.data.fonts.load(FONT)
    c.body, c.size, c.align_x, c.align_y = body, size, "CENTER", "BOTTOM_BASELINE"
    c.extrude, c.bevel_depth, c.bevel_resolution = depth, .018, 3
    o = bpy.data.objects.new("title", c)
    o.location, o.rotation_euler = loc, rot
    o.data.materials.append(mat)
    bpy.context.scene.collection.objects.link(o)
    return o


def stage(position):
    scene.reset()
    M = scene.materials()
    scene.board(M)
    shapes, P = chess_set.build_set(96), {}
    for r, row in enumerate(position.splitlines()):
        for f, ch in enumerate(row.split()):
            if ch == ".":
                continue
            color = "w" if ch.isupper() else "b"
            me = bpy.data.meshes.get(ch + "_mesh") or shapes[ch.lower()].data.copy()
            if me.name != ch + "_mesh":
                me.name = ch + "_mesh"
                me.materials.clear()
                me.materials.append(M[color])
            name = scene.FILES[f] + str(8 - r)
            o = bpy.data.objects.new(name, me)
            o.location = scene.sq(name)
            o.rotation_euler.z = (math.pi if color == "b" else 0) + (math.radians(-38 if color == "w" else 38) if ch.lower() == "n" else 0)
            bpy.context.scene.collection.objects.link(o)
            P[name] = o
    for o in shapes.values():
        bpy.data.objects.remove(o)
    return M, P


def title(samples):
    M, P = stage(CASTLED)
    scene.lights()
    brass = metal("Brass", (.86, .58, .24), .22)
    text("Chess Assistant", 2.4, (0, 7.2, 2.25), brass)
    scene.slab("wall", (60, .2, 30), (0, 13, 10), M["table"], 0)
    scene.area((0, -4, 9), (0, 7.2, 3), 5, 1900, (1, .86, .66))     # lifts the lettering
    scene.area((0, 9.5, .6), (0, 13, 4.5), 5, 420, (1, .50, .20))   # warm glow on the wall
    scene.cycles(1000, 540, samples)
    cam = scene.camera((0, -11, 4.2), (0, 1.6, .8), 40, fstop=1.4, focus=(0, -1.5, .7))
    return cam


def aim(cam, t):
    """t from -1 to 1: a slow sweep around the board."""
    a = math.radians(17 * t)
    loc, target = Vector((16.2 * math.sin(a), -16.2 * math.cos(a) + 1, 6.6 - .5 * abs(t))), Vector((0, 1.5, 1.15))
    cam.location = loc
    cam.rotation_euler = (target - loc).to_track_quat("-Z", "Y").to_euler()


def main():
    mode, out = sys.argv[1], Path(sys.argv[2]).resolve()
    if mode == "still":
        cam = title(24)
        aim(cam, float(sys.argv[3]) if len(sys.argv) > 3 else 0)
        return scene.render(out)
    out.mkdir(parents=True, exist_ok=True)
    if mode == "title":
        cam = title(20)
        for i in range(FRAMES):
            f = out / f"{i:03}.png"
            if not f.exists():
                aim(cam, -math.cos(math.pi * i / (FRAMES - 1)))
                scene.render(f)
    if mode == "cards":
        for name in sys.argv[3:] or CARDS:
            card(name)
            scene.render(out / f"{name}.png")


def board_from(rows):
    return "\n".join(" ".join(r) for r in rows.split("/"))


def shot(loc, target, lens, fstop, focus):
    scene.cycles(720, 450, 36)
    scene.camera(loc, target, lens, fstop=fstop, focus=focus)


def card(name):
    """One close-up per feature. Every position is a legal one."""
    if name == "ask":          # 4. Nxe5 Qg5: the queen hits e5 and g2
        stage(board_from("r.b.kbnr/pppp.ppp/......../....N.q./..BnP.../......../PPPP.PPP/RNBQK..R"))
        scene.lights()
        for s in ("e5", "g2"):
            hero.outline(s, CORAL)
            hero.arrow("g5", s, CORAL)
        shot((6.6, -6.4, 4.6), (1.3, -.6, .35), 46, 1.6, (2.5, .5, .7))
    elif name == "learn":      # Nc7+: king and rook forked
        stage(board_from("r.bqkb.r/.pN..ppp/p...pn../...p..../...P.B../......../PPP.PPPP/R..QKBNR"))
        scene.lights()
        for s in ("e8", "a8"):
            hero.outline(s, GOLD)
            hero.arrow("c7", s, GOLD)
        shot((-5.6, -2.6, 4.3), (-1.6, 3.0, .35), 44, 1.6, (-1.5, 2.5, .6))
    elif name == "practice":   # two kings face to face
        M, P = stage(board_from("......../......../....k.../......../....K.../......../......../........"))
        scene.lights()
        wall(M, 9, (.5, 9))
        side_wall(M)
        shot((-6.4, -1.2, 1.7), (.5, .5, .9), 58, 1.4, (.5, .5, 1))
    elif name == "review":     # the losing king is laid down
        M, P = stage(board_from("....r.k./.....ppp/......../......../......../.....q../.....P.P/......K."))
        scene.lights()
        k = P["g1"]
        k.rotation_euler = (0, math.radians(90), math.radians(-150))
        k.location = scene.sq("g1") + Vector((.35, .1, .37))
        shot((5.6, -8.6, 3.0), (1.9, -2.6, .35), 58, 1.4, (2.5, -3.4, .4))
    elif name == "screen":     # the same position on a monitor and on the board
        M, P = stage(CASTLED)
        scene.lights(.8)
        wall(M, 13, (0, 13))
        monitor(Path(__file__).resolve().parent.parent / "docs/media/app-board.png")
        shot((-3.4, -13.2, 5.4), (.1, 2.6, 2.0), 40, 2.8, (0, 3, 1.5))
    elif name == "set":        # the original set
        scene.reset()
        M = scene.materials()
        for i, (k, o) in enumerate(chess_set.build_set(96).items()):
            for c, y in (("w", 0), ("b", 1.25)):
                p = bpy.data.objects.new(k + c, o.data.copy())
                p.data.materials.clear()
                p.data.materials.append(M[c])
                p.location = (i - 2.5, y, 0)
                p.rotation_euler.z = math.radians(-62) if k == "n" else 0
                bpy.context.scene.collection.objects.link(p)
            bpy.data.objects.remove(o)
        scene.slab("table", (60, 60, .2), (0, 0, -.1), M["table"], 0)
        scene.lights()
        wall(M, 8, (0, 8))
        shot((-2.2, -8.2, 2.7), (0, .5, .72), 50, 1.8, (0, 0, .8))


def wall(M, y, light):
    scene.slab("wall", (80, .2, 40), (0, y, 15), M["table"], 0)
    scene.area((light[0], y - 3, .5), (light[0], y, 4), 4, 330, (1, .50, .20))


def side_wall(M):
    scene.slab("side", (.2, 80, 40), (12, 0, 15), M["table"], 0)
    scene.area((9, .5, .5), (12, .5, 4), 4, 330, (1, .50, .20))


CARDS = ["ask", "learn", "practice", "review", "screen", "set"]


def monitor(picture):
    """A thin display showing a real picture of the app's board."""
    dark = metal("Case", (.03, .03, .035), .35)
    scene.slab("case", (6.5, .16, 6.5), (0, 6.6, 3.45), dark, .05)
    scene.slab("neck", (.7, .16, 1.0), (0, 6.75, .1), dark, .03)
    scene.slab("foot", (2.6, 1.3, .08), (0, 6.75, -.15), dark, .03)
    m = bpy.data.materials.new("Screen")
    m.use_nodes = True
    N, L = m.node_tree.nodes, m.node_tree.links
    b = next(n for n in N if n.type == "BSDF_PRINCIPLED")
    t = N.new("ShaderNodeTexImage")
    t.image = bpy.data.images.load(str(picture))
    b.inputs["Base Color"].default_value = (0, 0, 0, 1)
    b.inputs["Roughness"].default_value = .25
    L.new(t.outputs[0], b.inputs["Emission Color"])
    b.inputs["Emission Strength"].default_value = 1.0
    me = bpy.data.meshes.new("screen")
    me.from_pydata([(-3.1, 6.51, .35), (3.1, 6.51, .35), (3.1, 6.51, 6.55), (-3.1, 6.51, 6.55)], [], [(0, 1, 2, 3)])
    uv = me.uv_layers.new()
    for i, c in enumerate(((0, 0), (1, 0), (1, 1), (0, 1))):
        uv.data[i].uv = c
    me.materials.append(m)
    bpy.context.scene.collection.objects.link(bpy.data.objects.new("screen", me))


if __name__ == "__main__":
    main()
