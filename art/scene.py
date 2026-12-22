"""Materials, board, light and camera shared by every render."""
import math

import bpy
from mathutils import Vector

import chess_set

FILES = "abcdefgh"


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.preferences.addon_enable(module="cycles")


def sq(name):
    return Vector((FILES.index(name[0]) - 3.5, int(name[1]) - 4.5, 0))


def wood(name, dark, light, rough=.32, scale=1.0, axis="Z", coat=.25, sss=0.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    N, L = nt.nodes, nt.links
    bsdf = next(n for n in N if n.type == "BSDF_PRINCIPLED")
    tc, info = N.new("ShaderNodeTexCoord"), N.new("ShaderNodeObjectInfo")
    mp = N.new("ShaderNodeMapping")
    st = [7.0, 7.0, 7.0]
    st["XYZ".index(axis)] = .55
    mp.inputs["Scale"].default_value = [s * scale for s in st]
    L.new(tc.outputs["Object"], mp.inputs["Vector"])
    rnd = N.new("ShaderNodeVectorMath")
    rnd.operation = "SCALE"
    rnd.inputs[0].default_value = (17, 31, 53)
    L.new(info.outputs["Random"], rnd.inputs["Scale"])
    L.new(rnd.outputs[0], mp.inputs["Location"])
    n1, n2 = N.new("ShaderNodeTexNoise"), N.new("ShaderNodeTexNoise")
    n1.inputs["Scale"].default_value, n1.inputs["Detail"].default_value = 1.0, 6
    n1.inputs["Distortion"].default_value = .8
    n2.inputs["Scale"].default_value, n2.inputs["Detail"].default_value = 7.0, 4
    for n in (n1, n2):
        L.new(mp.outputs[0], n.inputs["Vector"])
    mix = N.new("ShaderNodeMath")
    mix.operation = "MULTIPLY_ADD"
    mix.inputs[1].default_value = .35
    L.new(n2.outputs[0], mix.inputs[0])
    L.new(n1.outputs[0], mix.inputs[2])
    ramp = N.new("ShaderNodeValToRGB")
    ramp.color_ramp.elements[0].position, ramp.color_ramp.elements[1].position = .45, .85
    ramp.color_ramp.elements[0].color, ramp.color_ramp.elements[1].color = (*dark, 1), (*light, 1)
    L.new(mix.outputs[0], ramp.inputs[0])
    L.new(ramp.outputs[0], bsdf.inputs["Base Color"])
    bump = N.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value, bump.inputs["Distance"].default_value = .10, .01
    L.new(n2.outputs[0], bump.inputs["Height"])
    L.new(bump.outputs[0], bsdf.inputs["Normal"])
    bsdf.inputs["Roughness"].default_value = rough
    bsdf.inputs["Coat Weight"].default_value = coat
    bsdf.inputs["Coat Roughness"].default_value = .18
    if sss:
        bsdf.inputs["Subsurface Weight"].default_value = sss
        bsdf.inputs["Subsurface Radius"].default_value = (.12, .07, .04)
        bsdf.inputs["Subsurface Scale"].default_value = .5
    return m


def glow(name, color, strength=3.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = next(n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
    b.inputs["Base Color"].default_value = (*color, 1)
    b.inputs["Emission Color"].default_value = (*color, 1)
    b.inputs["Emission Strength"].default_value = strength
    return m


def materials():
    return dict(
        w=wood("Ivory", (.62, .47, .30), (.80, .69, .51), rough=.30, scale=.8, sss=.12),
        b=wood("Walnut", (.018, .008, .005), (.085, .036, .018), rough=.26, coat=.4),
        light=wood("Maple", (.46, .29, .15), (.66, .47, .28), rough=.38, axis="Y"),
        dark=wood("Dark walnut", (.050, .022, .012), (.15, .070, .036), rough=.36, axis="Y"),
        frame=wood("Frame", (.022, .010, .006), (.065, .028, .015), rough=.30, axis="X"),
        table=wood("Table", (.030, .019, .013), (.075, .046, .030), rough=.50, scale=.25, axis="X", coat=0),
        brass=glow("Inlay", (.80, .62, .38), .35))


def slab(name, size, loc, mat, bevel=.012):
    ob = chess_set.box(size, (0, 0, 0), bevel=bevel)
    ob.name, ob.location = name, loc
    ob.data.materials.append(mat)
    return ob


def board(M):
    for f in range(8):
        for r in range(8):
            slab("sq", (.996, .996, .12), (f - 3.5, r - 3.5, -.06), M["light" if (f + r) % 2 else "dark"], .006)
    for s in (-1, 1):
        slab("rail", (9.3, .64, .20), (0, s * 4.33, -.085), M["frame"], .04)
        o = slab("rail", (8.02, .64, .20), (s * 4.33, 0, -.085), M["frame"], .04)
        o.rotation_euler.z = math.pi / 2
    for i in range(8):
        for text, loc in ((FILES[i], (i - 3.5, -4.33, .017)), (str(i + 1), (-4.33, i - 3.5, .017))):
            c = bpy.data.curves.new("t", "FONT")
            c.body, c.size, c.align_x, c.align_y = text, .30, "CENTER", "CENTER"
            o = bpy.data.objects.new("t", c)
            o.location = loc
            o.data.materials.append(M["brass"])
            bpy.context.scene.collection.objects.link(o)
    slab("table", (60, 60, .2), (0, 0, -.29), M["table"], 0)


def area(loc, target, size, power, color):
    l = bpy.data.lights.new("a", "AREA")
    l.shape, l.size, l.energy, l.color = "DISK", size, power, color
    o = bpy.data.objects.new("a", l)
    o.location = loc
    o.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()
    bpy.context.scene.collection.objects.link(o)


def lights(k=1.0):
    area((-7, 1.5, 6.5), (0, 0, 0), 4.0, 900 * k, (1, .87, .72))     # window, from the side
    area((6, 7, 5), (0, 0, 0), 3.0, 420 * k, (.72, .82, 1))          # cool edge light from behind
    area((3, -9, 7), (0, 0, 0), 6.0, 190 * k, (1, .93, .85))         # soft fill
    w = bpy.data.worlds.new("w")
    bpy.context.scene.world = w
    w.use_nodes = True
    bg = next(n for n in w.node_tree.nodes if n.type == "BACKGROUND")
    bg.inputs[0].default_value, bg.inputs[1].default_value = (.05, .045, .05, 1), .7


def camera(loc, target, lens, fstop=None, focus=None):
    c = bpy.data.cameras.new("c")
    c.lens = lens
    o = bpy.data.objects.new("c", c)
    o.location = loc
    o.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()
    bpy.context.scene.collection.objects.link(o)
    bpy.context.scene.camera = o
    if fstop:
        c.dof.use_dof, c.dof.aperture_fstop = True, fstop
        c.dof.focus_distance = (Vector(focus or target) - Vector(loc)).length
    return o


def cycles(w, h, samples, transparent=False):
    s = bpy.context.scene
    s.render.engine = "CYCLES"
    s.cycles.device, s.cycles.samples = "CPU", samples
    s.cycles.use_adaptive_sampling, s.cycles.adaptive_threshold = True, .03
    s.cycles.use_denoising = True
    s.cycles.max_bounces, s.cycles.caustics_reflective, s.cycles.caustics_refractive = 5, False, False
    s.render.resolution_x, s.render.resolution_y, s.render.resolution_percentage = w, h, 100
    s.render.film_transparent = transparent
    s.render.use_persistent_data = True
    s.render.image_settings.file_format = "PNG"
    s.render.image_settings.color_mode = "RGBA" if transparent else "RGB"
    s.view_settings.view_transform = "AgX"
    s.view_settings.look = "AgX - Medium High Contrast"
    s.view_settings.exposure = .35


def render(path):
    bpy.context.scene.render.filepath = str(path)
    bpy.ops.render.render(write_still=True)
