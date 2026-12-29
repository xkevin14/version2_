"""Genera las piezas (.glb) y los renders de los casos.

blender --background --factory-startup --python blender/build.py -- <parts|herencia|clausula|local|acuerdo> [--draft]
"""
import math
import os
import random
import sys

import bmesh
import bpy
from mathutils import Vector

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ARGS = sys.argv[sys.argv.index("--") + 1:]
DRAFT = "--draft" in ARGS
random.seed(7)


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.world = bpy.data.worlds.new("World")
    scene.world.use_nodes = True
    return scene


def rgb(hex_color):
    c = [int(hex_color[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    return tuple(x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c) + (1,)


def material(name, color, rough=0.5, bump=0.0, bump_scale=40, **inputs):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nodes, links = m.node_tree.nodes, m.node_tree.links
    b = nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = rgb(color)
    b.inputs["Roughness"].default_value = rough
    for key, value in inputs.items():
        b.inputs[key.replace("_", " ")].default_value = value
    if bump:
        noise, node = nodes.new("ShaderNodeTexNoise"), nodes.new("ShaderNodeBump")
        coord = nodes.new("ShaderNodeTexCoord")
        noise.inputs["Scale"].default_value = bump_scale
        noise.inputs["Detail"].default_value = 6
        node.inputs["Strength"].default_value = bump
        node.inputs["Distance"].default_value = 0.02
        links.new(coord.outputs["Object"], noise.inputs["Vector"])
        links.new(noise.outputs["Fac"], node.inputs["Height"])
        links.new(node.outputs["Normal"], b.inputs["Normal"])
    return m


def finish(obj, mat=None, bevel=0.0, segments=4, smooth=True):
    if mat:
        obj.data.materials.clear()
        obj.data.materials.append(mat)
    if bevel:
        mod = obj.modifiers.new("Bevel", "BEVEL")
        mod.width, mod.segments, mod.limit_method = bevel, segments, "ANGLE"
    if smooth:
        for p in obj.data.polygons:
            p.use_smooth = True
        if bevel:
            obj.modifiers.new("Normals", "WEIGHTED_NORMAL")
    return obj


def box(name, size, loc=(0, 0, 0), mat=None, bevel=0.0, segments=4, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc, rotation=rot)
    o = bpy.context.object
    o.name, o.scale = name, size
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    return finish(o, mat, bevel, segments)


def cylinder(name, r, depth, loc=(0, 0, 0), mat=None, bevel=0.0, verts=96, rot=(0, 0, 0), segments=4):
    bpy.ops.mesh.primitive_cylinder_add(radius=r, depth=depth, location=loc, vertices=verts, rotation=rot)
    o = bpy.context.object
    o.name = name
    return finish(o, mat, bevel, segments)


def sphere(name, r, loc=(0, 0, 0), mat=None, seg=64, scale=(1, 1, 1)):
    bpy.ops.mesh.primitive_uv_sphere_add(radius=r, location=loc, segments=seg, ring_count=seg // 2)
    o = bpy.context.object
    o.name, o.scale = name, scale
    return finish(o, mat)


def lathe(name, profile, mat=None, steps=96, loc=(0, 0, 0)):
    """Revoluciona una lista de puntos (radio, altura) alrededor de Z."""
    bm = bmesh.new()
    rings = [[bm.verts.new((r * math.cos(a), r * math.sin(a), z))
              for a in (2 * math.pi * i / steps for i in range(steps))] for r, z in profile]
    for a, b in zip(rings, rings[1:]):
        for i in range(steps):
            j = (i + 1) % steps
            bm.faces.new((a[i], a[j], b[j], b[i]))
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    o = bpy.data.objects.new(name, me)
    o.location = loc
    bpy.context.collection.objects.link(o)
    return finish(o, mat)


def area(loc, target, size, power, color="#ffffff"):
    light = bpy.data.lights.new("Area", "AREA")
    light.shape, light.size, light.energy, light.color = "DISK", size, power, rgb(color)[:3]
    o = bpy.data.objects.new("Area", light)
    o.location = loc
    o.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()
    bpy.context.collection.objects.link(o)


def camera(loc, target, lens=50, fstop=0, focus=None):
    cam = bpy.data.cameras.new("Camera")
    cam.lens = lens
    o = bpy.data.objects.new("Camera", cam)
    o.location = loc
    o.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()
    bpy.context.collection.objects.link(o)
    if fstop:
        cam.dof.use_dof, cam.dof.aperture_fstop = True, fstop
        cam.dof.focus_distance = (Vector(focus or target) - Vector(loc)).length
    bpy.context.scene.camera = o


def ambient(color, strength):
    bg = bpy.context.scene.world.node_tree.nodes["Background"]
    bg.inputs[0].default_value, bg.inputs[1].default_value = rgb(color), strength


def backdrop(mat, y=4):
    """Fondo infinito de estudio."""
    pts = [(-9, 0)] + [(y - 2 + 2 * math.sin(a), 2 - 2 * math.cos(a))
                       for a in (math.pi / 2 * i / 24 for i in range(25))] + [(y, 14)]
    verts = [(x, py, z) for x in (-14, 14) for py, z in pts]
    n = len(pts)
    me = bpy.data.meshes.new("Backdrop")
    me.from_pydata(verts, [], [(i, i + 1, n + i + 1, n + i) for i in range(n - 1)])
    o = bpy.data.objects.new("Backdrop", me)
    bpy.context.collection.objects.link(o)
    finish(o, mat)


def render(name):
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    prefs = bpy.context.preferences.addons["cycles"].preferences
    prefs.compute_device_type = "OPTIX"
    prefs.get_devices()
    for d in prefs.devices:
        d.use = d.type == "OPTIX"
    c = scene.cycles
    c.device, c.samples, c.use_denoising = "GPU", 24 if DRAFT else 220, True
    c.max_bounces, c.transmission_bounces, c.sample_clamp_indirect = 10, 10, 6
    scene.view_settings.view_transform = "AgX"
    scene.view_settings.look = "AgX - Medium High Contrast"
    r = scene.render
    r.resolution_x, r.resolution_y = 1920, 1200
    r.resolution_percentage = 35 if DRAFT else 100
    r.image_settings.file_format, r.image_settings.quality = "WEBP", 86
    folder = os.path.join(ROOT, "blender", "drafts") if DRAFT else os.path.join(ROOT, "public", "work")
    r.filepath = os.path.join(folder, name + ".webp")
    bpy.ops.render.render(write_still=True)


def parts():
    reset()
    tile = box("Tile", (1, 1, 0.42), bevel=0.13, segments=2)
    bm = bmesh.new()
    bm.from_mesh(tile.data)
    top = max(bm.faces, key=lambda f: f.calc_center_median().z)
    bmesh.ops.inset_individual(bm, faces=[top], thickness=0.2)
    bmesh.ops.translate(bm, verts=top.verts, vec=(0, 0, -0.07))
    bm.to_mesh(tile.data)
    bm.free()
    lathe("Knob", [(0.001, 0.13), (0.26, 0.15), (0.33, 0.24), (0.42, 0.24), (0.48, 0.17), (0.5, 0.06),
                   (0.5, -0.12), (0.44, -0.2), (0.001, -0.2)], steps=24)
    for i, r in enumerate((1.0, 0.84, 0.68)):
        w = 0.045
        ring = lathe("Ring%d" % i, [(r - w, -w * 1.3), (r + w, -w * 1.3), (r + w * 1.25, 0), (r + w, w * 1.3),
                                    (r - w, w * 1.3), (r - w, -w * 1.3)], steps=96)
        ring.select_set(False)
        axis = i * math.pi / 2
        pins = []
        for s in (0, math.pi):
            a = axis + s
            pins.append(cylinder("Pin", 0.06, 0.2, (r * math.cos(a), r * math.sin(a), 0), bevel=0.015,
                                 verts=20, rot=(0, math.pi / 2, a), segments=2))
        bpy.ops.object.select_all(action="DESELECT")
        for o in pins + [ring]:
            bpy.context.view_layer.objects.active = o
            o.select_set(True)
        bpy.ops.object.convert(target="MESH")
        bpy.context.view_layer.objects.active = ring
        bpy.ops.object.join()
    bpy.ops.export_scene.gltf(filepath=os.path.join(ROOT, "public", "models", "parts.glb"), export_format="GLB",
                              export_apply=True, export_materials="NONE", export_texcoords=False)


def extrude(name, profile, depth, loc=(0, 0, 0), mat=None, bevel=0.0, rot=0):
    """Extruye un perfil (x, z) a lo largo de Y."""
    n = len(profile)
    verts = [(x, y, z) for y in (-depth / 2, depth / 2) for x, z in profile]
    faces = [tuple(range(n)), tuple(range(2 * n - 1, n - 1, -1))]
    faces += [(i, i + n, (i + 1) % n + n, (i + 1) % n) for i in range(n)]
    me = bpy.data.meshes.new(name)
    me.from_pydata(verts, [], faces)
    bm = bmesh.new()
    bm.from_mesh(me)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(me)
    bm.free()
    o = bpy.data.objects.new(name, me)
    o.location, o.rotation_euler = loc, (0, 0, rot)
    bpy.context.collection.objects.link(o)
    return finish(o, mat, bevel)


def attach(parent, *children):
    bpy.context.view_layer.update()
    for c in children:
        c.parent = parent
        c.matrix_parent_inverse = parent.matrix_world.inverted()


def herencia():
    """Una casa partida en dos mitades."""
    reset()
    ambient("#6b4a1c", 0.45)
    backdrop(material("Wall", "#b9802f", 0.9, bump=0.12, bump_scale=70))
    clay = material("Clay", "#eee5d4", 0.6, bump=0.05, bump_scale=120)
    roof = material("Roof", "#a8442a", 0.6, bump=0.1, bump_scale=60)
    dark = material("Dark", "#23302b", 0.35)
    copper = material("Copper", "#c9764a", 0.28, Metallic=1.0)
    for s in (-1, 1):
        half = extrude("Half", [(0, 0), (s * 1.35, 0), (s * 1.35, 1.5), (0, 2.55)], 2.0, mat=clay, bevel=0.03)
        slope = math.atan2(1.05, 1.35)
        slab = box("Slab", (1.98, 2.36, 0.13), (s * 0.79, 0, 2.03), roof, 0.035, rot=(0, s * slope, 0))
        window = box("Window", (0.5, 0.06, 0.56), (s * 0.78, -1.0, 0.98), dark, 0.02)
        sill = box("Sill", (0.62, 0.16, 0.07), (s * 0.78, -1.03, 0.66), copper, 0.02)
        door = box("Door", (0.3, 0.07, 0.95), (s * 0.16, -1.0, 0.49), roof, 0.015)
        parts = [slab, window, sill, door]
        if s > 0:
            parts.append(box("Chimney", (0.32, 0.36, 0.8), (0.86, 0.3, 2.35), clay, 0.03))
        else:
            parts.append(sphere("Handle", 0.035, (-0.07, -1.05, 0.5), copper, 24))
        attach(half, *parts)
        half.location, half.rotation_euler = (s * 0.3, 0 if s < 0 else 0.12, 0), (0, 0, s * -0.16)
    for x, y, r in ((-2.5, 0.9, 0.55), (-3.05, 0.2, 0.36), (2.75, 1.0, 0.62)):
        cylinder("Trunk", 0.05, 0.5, (x, y, 0.25), copper)
        sphere("Tree", r, (x, y, 0.45 + r), material("Leaf", "#4f6b45", 0.9, bump=0.5, bump_scale=9))
    area((-4.5, -4, 6), (0, 0, 1), 1.6, 760, "#ffe6c4")
    area((4.5, -3, 3), (0, 0, 1), 3, 110, "#ffb27a")
    area((0, 3, 6.5), (0, 0, 1.5), 2, 260, "#ffd9a0")
    camera((1.5, -9.4, 3.3), (0.05, 0, 1.3), 58, 5, (0, -1, 1.2))
    render("herencia")


def clausula():
    """Una lupa sobre la frase que importa."""
    reset()
    ambient("#3a1512", 0.4)
    backdrop(material("Desk", "#6b2119", 0.7, bump=0.15, bump_scale=30))
    paper = material("Paper", "#f1e9da", 0.85, bump=0.06, bump_scale=200)
    ink = material("Ink", "#3b3633", 0.8)
    mark = material("Mark", "#d2592f", 0.6)
    copper = material("Copper", "#c9764a", 0.25, Metallic=1.0)
    wood = material("Wood", "#1d1a18", 0.35, Coat_Weight=0.5)
    for i, r in enumerate((0.16, 0.05, -0.09)):
        box("Sheet", (3.3, 4.5, 0.025), (-0.15 + i * 0.12, 0.1, 0.02 + i * 0.035), paper, 0.006, 2, rot=(0, 0, r))
    page = bpy.context.object
    lines = []
    for i in range(17):
        y = 1.75 - i * 0.215
        if i in (0, 5, 11):
            lines.append(box("Head", (1.1, 0.075, 0.004), (-0.85, y, 0.0), ink, rot=(0, 0, 0)))
            continue
        important = i == 8
        width = 2.6 if i not in (4, 10, 15) else 1.5
        lines.append(box("Line", (width, 0.085 if important else 0.042, 0.004), (-1.4 + width / 2, y, 0), mark if important else ink))
    lines.append(box("Sign", (1.0, 0.012, 0.004), (0.8, -2.0, 0), ink))
    for o in lines:
        o.parent = page
        o.location.z = 0.0145
    lens = lathe("Lens", [(0.001, 0.09), (0.3, 0.08), (0.6, 0.045), (0.8, 0.0), (0.6, -0.045), (0.3, -0.08), (0.001, -0.09)],
                 material("Glass", "#ffffff", 0.0, IOR=1.22, Transmission_Weight=1.0), loc=(0.42, -0.27, 0.42))
    bpy.ops.mesh.primitive_torus_add(major_radius=0.84, minor_radius=0.075, location=lens.location, major_segments=96, minor_segments=24)
    ring = finish(bpy.context.object, copper)
    neck = cylinder("Neck", 0.07, 0.34, (1.4, -0.97, 0.42), copper, 0.02, rot=(0, math.pi / 2, -0.62))
    handle = cylinder("Handle", 0.13, 1.5, (2.13, -1.49, 0.42), wood, 0.06, rot=(0, math.pi / 2, -0.62))
    attach(ring, lens, neck, handle)
    ring.rotation_euler = (0.05, 0.16, 0)
    area((-4, 2.5, 5), (0, 0, 0), 1.0, 520, "#ffe0bd")
    area((4, -4, 4), (0, 0, 0), 4, 120, "#ff9a70")
    camera((0.9, -5.6, 5.9), (0.35, -0.15, 0.1), 50, 4, (0.4, 0.1, 0.4))
    render("clausula")


def local():
    """Una tienda de barrio con el toldo abierto."""
    reset()
    ambient("#1c4a4c", 0.5)
    backdrop(material("Wall", "#27666a", 0.9, bump=0.12, bump_scale=70))
    clay = material("Clay", "#ece3d2", 0.6, bump=0.05, bump_scale=120)
    red = material("Red", "#b4472a", 0.55)
    dark = material("Dark", "#17302f", 0.12, Coat_Weight=0.5)
    copper = material("Copper", "#c9764a", 0.28, Metallic=1.0)
    lit = material("Lit", "#ffc983", 0.6, Emission_Color=rgb("#ffb35c"), Emission_Strength=1.6)
    box("Pavement", (5.4, 3.4, 0.14), (0, -0.4, 0.07), clay, 0.05)
    box("Shop", (4.2, 1.8, 2.7), (0, 0.2, 1.49), clay, 0.06)
    box("Cornice", (4.5, 2.05, 0.16), (0, 0.2, 2.9), red, 0.04)
    box("Sign", (2.7, 0.1, 0.36), (0, -0.74, 2.5), copper, 0.04)
    box("Glass", (2.2, 0.05, 1.25), (-0.7, -0.71, 1.12), lit, 0.02)
    for x in (-1.83, -0.7, 0.43):
        box("Frame", (0.07, 0.12, 1.36), (x, -0.73, 1.12), dark, 0.015)
    for z in (0.46, 1.78):
        box("Frame", (2.33, 0.12, 0.07), (-0.7, -0.73, z), dark, 0.015)
    box("Door", (0.82, 0.08, 1.66), (1.25, -0.72, 0.97), red, 0.025)
    box("DoorGlass", (0.54, 0.05, 0.9), (1.25, -0.76, 1.22), lit, 0.02)
    sphere("Knob", 0.05, (0.95, -0.8, 0.8), copper, 24)
    for i in range(10):
        box("Awning", (0.42, 1.05, 0.07), (-1.89 + i * 0.42, -1.12, 2.02), red if i % 2 else clay, 0.02, rot=(0.42, 0, 0))
        cylinder("Fringe", 0.21, 0.06, (-1.89 + i * 0.42, -1.6, 1.8), red if i % 2 else clay, 0.012, rot=(math.pi / 2, 0, 0))
    goods = [("#d98a5b", 0.2), ("#ece3d2", 0.28), ("#b4472a", 0.16), ("#7d9b6a", 0.24), ("#d9b25b", 0.18)]
    for i, (color, r) in enumerate(goods):
        lathe("Vase", [(0.001, 0), (r * 0.6, 0), (r, r * 0.9), (r * 0.5, r * 1.8), (r * 0.62, r * 2.1), (0.001, r * 1.9)],
              material("Vase", color, 0.5), loc=(-1.55 + i * 0.42, -0.98, 0.14))
    for x in (2.25, -2.35):
        cylinder("Pot", 0.2, 0.32, (x, -1.0, 0.3), copper, 0.03)
        sphere("Bush", 0.33, (x, -1.0, 0.72), material("Leaf", "#5d7d4c", 0.9, bump=0.5, bump_scale=9))
    area((-4.5, -4.5, 6), (0, 0, 1), 1.6, 760, "#ffe6c4")
    area((5, -3, 3), (0, 0, 1), 3, 130, "#9fe0dc")
    area((0, 3, 6.5), (0, 0, 1.5), 2, 240, "#d6fff8")
    camera((2.3, -10.2, 3.2), (0.05, 0, 1.45), 58, 5, (0, -1, 1.4))
    render("local")


def acuerdo():
    """Dos sillas y una mesa al atardecer."""
    reset()
    ambient("#2b3f63", 0.6)
    backdrop(material("Room", "#1f3354", 0.85, bump=0.1, bump_scale=60), 5)
    bone = material("Bone", "#ece3d2", 0.55)
    red = material("Red", "#a83f27", 0.55)
    copper = material("Copper", "#c9764a", 0.28, Metallic=1.0)
    cylinder("Sun", 2.1, 0.05, (0, 4.2, 2.75), material("Glow", "#ffb27a", 1, Emission_Color=rgb("#ff9d63"), Emission_Strength=1.5), rot=(math.pi / 2, 0, 0))
    cylinder("Rug", 3.1, 0.04, (0, 0, 0.02), material("Rug", "#7a2a22", 0.95, bump=0.5, bump_scale=50), 0.015)
    cylinder("Top", 0.95, 0.08, (0, 0, 1.12), bone, 0.03)
    cylinder("Stem", 0.075, 1.05, (0, 0, 0.56), copper)
    cylinder("Foot", 0.45, 0.06, (0, 0, 0.07), copper, 0.02)
    box("Paper", (0.42, 0.58, 0.012), (0.02, -0.1, 1.168), material("Paper", "#ffffff", 0.9), rot=(0, 0, 0.2))
    cylinder("Pen", 0.018, 0.42, (0.36, -0.2, 1.182), copper, rot=(math.pi / 2, 0, -0.4), verts=20)
    for s, mat in ((-1, bone), (1, red)):
        seat = box("Seat", (0.95, 0.95, 0.13), (0, 0, 0.74), mat, 0.055, 6)
        back = box("Back", (0.12, 0.95, 0.95), (0.47, 0, 1.38), mat, 0.055, 6, rot=(0, 0.13, 0))
        legs = [cylinder("Leg", 0.035, 0.72, (x, y, 0.36), copper, 0.008, 24) for x in (-0.38, 0.38) for y in (-0.38, 0.38)]
        attach(seat, back, *legs)
        seat.location = (s * 1.85, -0.05, 0.74)
        seat.rotation_euler = (0, 0, (0 if s > 0 else math.pi) - s * 0.28)
    area((-4, -4, 5.5), (0, 0, 1), 1.4, 420, "#ffe9d2")
    area((3.5, 3, 3.5), (0, 0, 1), 1.6, 330, "#ff9d63")
    camera((0.0, -9.8, 2.7), (0, 0, 1.55), 55, 5, (0, 0, 1.2))
    render("acuerdo")


if __name__ == "__main__":
    {"parts": parts, "herencia": herencia, "clausula": clausula, "local": local, "acuerdo": acuerdo}[ARGS[0]]()
