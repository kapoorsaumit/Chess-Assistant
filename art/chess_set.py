"""Original chess set, modelled in code with Blender's Python module.

One board square is 1 unit. Every piece stands on z=0 with its centre at x=y=0.
White pieces face +y.
"""
import math

import bmesh
import bpy
import numpy as np
from mathutils import Matrix, Vector
from skimage.draw import polygon2mask
from skimage.measure import marching_cubes
from scipy.ndimage import distance_transform_edt, gaussian_filter


# ---------- profile helpers: every curve is a list of (radius, height) ----------
def bead(z0, z1, r, bulge, n=9):
    """A rounded ring from z0 to z1."""
    return [(r + bulge * math.sin(math.pi * i / n), z0 + (z1 - z0) * (1 - math.cos(math.pi * i / n)) / 2)
            for i in range(n + 1)]


def sweep(z0, r0, z1, r1, p=2.4, n=16):
    """A concave stem that flares at the bottom."""
    return [(r1 + (r0 - r1) * (1 - i / n) ** p, z0 + (z1 - z0) * i / n) for i in range(n + 1)]


def flare(z0, r0, z1, r1, p=2.2, n=12):
    """A stem that opens out towards the top."""
    return [(r0 + (r1 - r0) * (i / n) ** p, z0 + (z1 - z0) * i / n) for i in range(n + 1)]


def dome(zc, r, h, a0=0.0, a1=90.0, n=16):
    """Part of an ellipsoid of radius r and half height h. 0 deg is the equator."""
    return [(max(0.0, r * math.cos(math.radians(a0 + (a1 - a0) * i / n))),
             zc + h * math.sin(math.radians(a0 + (a1 - a0) * i / n))) for i in range(n + 1)]


def base(R):
    return ([(0, 0), (R * .94, 0)] + bead(0.0, .12, R * .94, R * .06)
            + [(R * .90, .125)] + bead(.13, .20, R * .84, R * .05) + [(R * .78, .205)])


def lathe(name, prof, seg=64):
    bm = bmesh.new()
    rings = []
    for r, z in prof:
        if r < 1e-5:
            rings.append([bm.verts.new((0, 0, z))])
        else:
            rings.append([bm.verts.new((r * math.cos(2 * math.pi * k / seg), r * math.sin(2 * math.pi * k / seg), z))
                          for k in range(seg)])
    for a, b in zip(rings, rings[1:]):
        for k in range(seg):
            q = [a[k % len(a)], a[(k + 1) % len(a)], b[(k + 1) % len(b)], b[k % len(b)]]
            q = list(dict.fromkeys(q))
            if len(q) > 2:
                bm.faces.new(q)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return to_object(name, bm)


def to_object(name, bm):
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    ob = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(ob)
    return ob


def apply_modifiers(ob):
    dg = bpy.context.evaluated_depsgraph_get()
    me = bpy.data.meshes.new_from_object(ob.evaluated_get(dg))
    ob.modifiers.clear()
    ob.data = me


def boolean(ob, cutter, op):
    m = ob.modifiers.new("b", "BOOLEAN")
    m.object, m.operation, m.solver = cutter, op, "EXACT"
    apply_modifiers(ob)
    bpy.data.objects.remove(cutter)


def box(size, loc, rot=(0, 0, 0), bevel=0.0):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1)
    bmesh.ops.scale(bm, vec=size, verts=bm.verts)
    if bevel:
        bmesh.ops.bevel(bm, geom=bm.edges[:], offset=bevel, segments=3, affect="EDGES", profile=.5)
    ob = to_object("box", bm)
    m = Matrix.Translation(loc)
    for a, ax in zip(rot, "XYZ"):
        m = m @ Matrix.Rotation(a, 4, ax)
    ob.data.transform(m)
    return ob


def join(obs, name):
    bm = bmesh.new()
    for o in obs:
        bm.from_mesh(o.data)
        bpy.data.objects.remove(o)
    return to_object(name, bm)


# ---------- pieces ----------
def pawn(seg):
    R = .30
    p = base(R) + sweep(.21, R * .72, .56, .098) + bead(.565, .625, .125, .05) + [(.10, .63)]
    p += dome(.775, .158, .158, -52, 90)
    return lathe("pawn", p, seg)


def rook(seg):
    R = .345
    p = base(R) + sweep(.21, R * .76, .70, .172) + bead(.705, .755, .195, .035) + [(.185, .76)]
    p += flare(.76, .185, .84, .245) + [(.252, .85), (.252, 1.03), (.244, 1.04), (.186, 1.04), (.178, 1.03), (.178, .93), (0, .93)]
    ob = lathe("rook", p, seg)
    for k in range(3):
        boolean(ob, box((.7, .078, .2), (0, 0, 1.065), (0, 0, math.pi / 3 * k + math.pi / 6)), "DIFFERENCE")
    return ob


def bishop(seg):
    R = .335
    p = base(R) + sweep(.21, R * .72, .80, .092) + bead(.805, .845, .15, .035) + bead(.85, .885, .115, .03) + [(.092, .89)]
    # a pointed mitre: swells quickly, then tapers
    n = 26
    for i in range(1, n + 1):
        t = i / n
        p.append((.092 * (1 - t) ** 2 + .305 * t ** .62 * (1 - t) ** .78 + .022 * t, .89 + .40 * t))
    p += dome(1.325, .046, .046, -58, 90, 10)
    ob = lathe("bishop", p, seg)
    boolean(ob, box((.036, .5, .30), (.135, 0, 1.165), (0, math.radians(38), 0)), "DIFFERENCE")
    return ob


def queen(seg):
    R = .365
    p = base(R) + sweep(.21, R * .74, 1.02, .108) + bead(1.025, 1.07, .165, .04) + bead(1.075, 1.11, .125, .03) + [(.11, 1.115)]
    p += flare(1.12, .11, 1.42, .232, 1.7) + [(.234, 1.435), (.214, 1.44), (.17, 1.405)]
    p += dome(1.40, .165, .10, 5, 72, 10) + dome(1.545, .056, .056, -50, 90, 10)
    ob = lathe("queen", p, seg)
    for k in range(9):
        a = 2 * math.pi * k / 9
        bm = bmesh.new()
        bmesh.ops.create_uvsphere(bm, u_segments=20, v_segments=12, radius=.058)
        c = to_object("c", bm)
        c.data.transform(Matrix.Translation((.236 * math.cos(a), .236 * math.sin(a), 1.455)))
        boolean(ob, c, "DIFFERENCE")
    return ob


def king(seg):
    R = .38
    p = base(R) + sweep(.21, R * .74, 1.10, .118) + bead(1.105, 1.155, .175, .042) + bead(1.16, 1.20, .135, .03) + [(.12, 1.205)]
    p += flare(1.21, .12, 1.48, .222, 1.5) + bead(1.485, 1.52, .218, .016) + [(.205, 1.525)]
    p += dome(1.525, .20, .10, 5, 78, 12) + [(.036, 1.63), (.030, 1.65)] + [(0, 1.65)]
    ob = lathe("king", p, seg)
    return join([ob, box((.062, .055, .24), (0, 0, 1.745), bevel=.012), box((.185, .047, .062), (0, 0, 1.762), bevel=.012)], "king")


def spline(pts, n=10):
    """Closed Catmull-Rom curve through the points."""
    P = np.array(pts, float)
    out = []
    for i in range(len(P)):
        a, b, c, d = P[i - 1], P[i], P[(i + 1) % len(P)], P[(i + 2) % len(P)]
        for t in np.linspace(0, 1, n, endpoint=False):
            out.append(.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t ** 2 + (3 * b - a - 3 * c + d) * t ** 3))
    return np.array(out)


def knight(seg, res=.0085):
    """Carved from a side profile: y points forward, z up, x is the thickness."""
    outline = spline([
        (-.215, .20), (-.262, .34), (-.268, .52), (-.232, .70), (-.165, .865), (-.085, .985), (-.035, 1.045),
        (-.012, 1.150), (.038, 1.070), (.085, 1.020), (.150, .955), (.215, .865), (.285, .775), (.318, .705),
        (.300, .640), (.245, .615), (.190, .640), (.130, .655), (.070, .640), (.060, .585), (.105, .500),
        (.165, .410), (.205, .310), (.215, .20)])
    ys, zs = np.arange(-.36, .40, res), np.arange(.14, 1.24, res)
    mask = polygon2mask((len(ys), len(zs)), np.c_[(outline[:, 0] - ys[0]) / res, (outline[:, 1] - zs[0]) / res])
    d = distance_transform_edt(mask) * res - distance_transform_edt(~mask) * res
    d = gaussian_filter(d, 1.0)
    Y, Z = np.meshgrid(ys, zs, indexing="ij")

    def blob(y, z, ry, rz, a=0.0):
        c, s = math.cos(a), math.sin(a)
        u, v = (Y - y) * c + (Z - z) * s, -(Y - y) * s + (Z - z) * c
        return np.exp(-((u / ry) ** 2 + (v / rz) ** 2))

    # broad at the chest, slim at the muzzle and ears
    width = np.interp(Z, [.2, .35, .6, .8, .95, 1.05, 1.15], [.205, .195, .160, .148, .118, .075, .040])
    width = width * (1 - .30 * np.clip((Y - .10) / .22, 0, 1) * (Z > .55))
    r = np.clip(d / .115, 0, 1)
    t = width * np.sqrt(np.clip(1 - (1 - r) ** 2, 0, 1))
    t += .026 * blob(.075, .755, .085, .085)                      # cheek
    t += .016 * blob(.120, .905, .050, .020, -.6)                 # brow
    t -= .045 * blob(.128, .872, .030, .020, -.5)                 # eye socket
    t += .040 * blob(.128, .872, .014, .011, -.5)                 # eye
    t -= .040 * blob(.283, .728, .016, .011, -.7)                 # nostril
    mouth = np.abs((Z - .672) - .16 * (Y - .27))
    t -= .034 * np.exp(-(mouth / .010) ** 2) * (Y > .195)         # mouth
    # mane: carved locks along the back of the neck
    back = np.interp(Z, [.2, .34, .52, .70, .865, .985, 1.05], [-.215, -.262, -.268, -.232, -.165, -.085, -.035])
    across = (Y - back) / .135
    on_mane = np.clip(1.25 - across, 0, 1) * np.clip((Z - .27) / .06, 0, 1) * np.clip((1.03 - Z) / .05, 0, 1)
    on_mane = np.clip(on_mane * 4, 0, 1)
    wave = np.sin(2 * math.pi * (Z + .55 * (Y - back)) / .092)
    t += on_mane * (.012 + .013 * wave)
    t -= .014 * np.exp(-((across - 1.12) / .10) ** 2) * (Z > .3) * (Z < 1.0)
    t = np.where(d > 0, np.maximum(t, 0), d)
    xs = np.arange(-.27, .27 + res, res)
    vol = t[None] - np.abs(xs)[:, None, None]
    # split the ears
    ear = (Z > 1.035)
    vol = np.where(ear[None], np.minimum(vol, np.abs(xs)[:, None, None] * 1.6 - (Z[None] - 1.035) * .28), vol)
    vol = gaussian_filter(vol, 1.1)
    v, f, _, _ = marching_cubes(vol, 0.0)
    v = v * res + np.array([xs[0], ys[0], zs[0]])
    me = bpy.data.meshes.new("head")
    me.from_pydata(v.tolist(), [], f[:, ::-1].tolist())
    head = bpy.data.objects.new("head", me)
    bpy.context.scene.collection.objects.link(head)
    s = head.modifiers.new("s", "SMOOTH")
    s.factor, s.iterations = .5, 3
    dec = head.modifiers.new("d", "DECIMATE")
    dec.ratio = 1.0 if seg >= 64 else .09
    apply_modifiers(head)
    R = .345
    stand = lathe("stand", base(R) + bead(.21, .262, R * .70, .022) + [(0, .27)], seg)
    return join([stand, head], "knight")


MAKERS = dict(p=pawn, r=rook, n=knight, b=bishop, q=queen, k=king)


def finish(ob, angle=35):
    """Smooth surfaces, crisp turned edges."""
    for f in ob.data.polygons:
        f.use_smooth = True
    bm = bmesh.new()
    bm.from_mesh(ob.data)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    for e in bm.edges:
        if len(e.link_faces) == 2:
            e.smooth = e.calc_face_angle(0) < math.radians(angle)
    bm.to_mesh(ob.data)
    bm.free()
    return ob


def build_set(seg=96):
    return {k: finish(f(seg), 60 if k == "n" else 35) for k, f in MAKERS.items()}
