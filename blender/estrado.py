"""Crea el escenario de la portada: un tribunal de noche con columnas a contraluz sobre un piso pulido.

blender --background --factory-startup --python blender/estrado.py -- [--draft]
Escribe public/person/estrado.webp
"""
import math
import os
import sys

import bpy

DRAFT = "--draft" in sys.argv
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "public", "person", "estrado.webp")

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene


def rgb(hexa):
    c = [int(hexa[i : i + 2], 16) / 255 for i in (1, 3, 5)]
    return [x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c] + [1]


def material(name, color, rough=0.5, metal=0.0, glow=0.0, scratch=0.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = rgb(color)
    b.inputs["Roughness"].default_value = rough
    b.inputs["Metallic"].default_value = metal
    if glow:
        b.inputs["Emission Color"].default_value = rgb(color)
        b.inputs["Emission Strength"].default_value = glow
    if scratch:
        t = m.node_tree
        n = t.nodes.new("ShaderNodeTexNoise")
        n.inputs["Scale"].default_value = 1.6
        n.inputs["Detail"].default_value = 6
        r = t.nodes.new("ShaderNodeMapRange")
        r.inputs["To Min"].default_value = rough - scratch
        r.inputs["To Max"].default_value = rough + scratch
        t.links.new(n.outputs["Fac"], r.inputs["Value"])
        t.links.new(r.outputs["Result"], b.inputs["Roughness"])
    return m


def mesh(name, verts, faces, mat, smooth=False):
    d = bpy.data.meshes.new(name)
    d.from_pydata(verts, [], faces)
    o = bpy.data.objects.new(name, d)
    scene.collection.objects.link(o)
    d.materials.append(mat)
    if smooth:
        d.polygons.foreach_set("use_smooth", [True] * len(d.polygons))
    return o


def arc(name, r, z0, z1, a0, a1, mat, thick=0.0, steps=96):
    """Muro curvo alrededor del origen; con grosor, también lleva tapa."""
    verts, faces = [], []
    for i in range(steps + 1):
        a = math.radians(a0 + (a1 - a0) * i / steps)
        s, c = math.sin(a), math.cos(a)
        verts += [(r * s, r * c, z0), (r * s, r * c, z1)]
        if thick:
            verts += [((r + thick) * s, (r + thick) * c, z1)]
    n = 3 if thick else 2
    for i in range(steps):
        k = i * n
        faces.append((k, k + n, k + n + 1, k + 1))
        if thick:
            faces.append((k + 1, k + n + 1, k + n + 2, k + 2))
    return mesh(name, verts, faces, mat, True)


floor = material("piso", "#0a1613", 0.16, 0.0, scratch=0.07)
wall = material("muro", "#0d2a24", 0.55)
brass = material("acero", "#8fa6a3", 0.3, 1.0, scratch=0.06)
dark = material("oscuro", "#0a1512", 0.3, 0.4)
strip = material("linea", "#ffd9a0", glow=3.2)

mesh("Piso", [(-30, -12, 0), (30, -12, 0), (30, 30, 0), (-30, 30, 0)], [(0, 1, 2, 3)], floor)
arc("Fondo", 15, 0, 12, -80, 80, wall)
# Estrado: dos gradas de acero con una línea de luz al pie.
arc("Grada 1", 7.6, 0, 0.42, -75, 75, brass, 0.7)
arc("Grada 2", 8.3, 0.42, 0.84, -75, 75, dark, 0.9)
arc("Luz de la grada", 7.57, 0.012, 0.035, -75, 75, strip)
arc("Luz de la grada 2", 8.27, 0.44, 0.458, -75, 75, strip)

# El muro del fondo da la luz; se apaga hacia la izquierda, donde va el titular.
def backlight(m, cx, cz, rx, rz, power):
    t = m.node_tree
    b = t.nodes["Principled BSDF"]
    g = t.nodes.new("ShaderNodeNewGeometry")
    v = t.nodes.new("ShaderNodeMapping")
    v.vector_type = "TEXTURE"
    v.inputs["Location"].default_value = (cx, 14, cz)
    v.inputs["Scale"].default_value = (rx, 1000, rz)
    s = t.nodes.new("ShaderNodeTexGradient")
    s.gradient_type = "SPHERICAL"
    ramp = t.nodes.new("ShaderNodeValToRGB")
    ramp.color_ramp.interpolation = "EASE"
    e = ramp.color_ramp.elements
    e[0].color, e[1].color = rgb("#03110e"), rgb("#a8f0dc")
    for pos, c in ((0.35, "#07352e"), (0.7, "#1f8f79")):
        e.new(pos).color = rgb(c)
    t.links.new(g.outputs["Position"], v.inputs["Vector"])
    t.links.new(v.outputs["Vector"], s.inputs["Vector"])
    t.links.new(s.outputs["Color"], ramp.inputs["Fac"])
    t.links.new(ramp.outputs["Color"], b.inputs["Emission Color"])
    b.inputs["Emission Strength"].default_value = power


backlight(wall, 3.9, 2.4, 11.5, 7.5, 0.62)

# Columnas estriadas, oscuras y a contraluz.
stone = material("piedra", "#16332c", 0.38, 0.15)
N, FLUTES = 13, 20
for i in range(N):
    a = math.radians(-60 + 120 * i / (N - 1))
    cx, cy = 11.3 * math.sin(a), 11.3 * math.cos(a)
    ring = []
    for k in range(FLUTES * 6):
        t = 2 * math.pi * k / (FLUTES * 6)
        r = 0.46 - 0.035 * abs(math.sin(t * FLUTES / 2)) ** 0.6
        ring.append((r * math.cos(t), r * math.sin(t)))
    n = len(ring)
    verts = [(cx + x, cy + y, 1.2) for x, y in ring] + [(cx + x * 0.86, cy + y * 0.86, 11) for x, y in ring]
    mesh(f"Columna {i}", verts, [(k, (k + 1) % n, n + (k + 1) % n, n + k) for k in range(n)], stone)
    for z, r, h in ((0.84, 0.66, 0.2), (1.04, 0.56, 0.18)):
        bpy.ops.mesh.primitive_cylinder_add(vertices=64, radius=r, depth=h, location=(cx, cy, z + h / 2))
        o = bpy.context.object
        o.data.materials.append(brass if r < 0.6 else stone)
        o.data.polygons.foreach_set("use_smooth", [abs(f.normal.z) < 0.5 for f in o.data.polygons])


def area(name, loc, target, size, power, color):
    d = bpy.data.lights.new(name, "AREA")
    d.size, d.energy, d.color = size, power, rgb(color)[:3]
    o = bpy.data.objects.new(name, d)
    o.location = loc
    scene.collection.objects.link(o)
    from mathutils import Vector

    o.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()


area("Baño del muro", (-1, 4, 5), (2.4, 11.3, 4), 3, 380, "#4fc4a4")
area("Cálida", (4.5, 1, 6), (2.6, 7.6, 0), 2, 260, "#ffcf94")
area("Relleno", (-6, 2, 5), (-5, 9, 1), 3, 70, "#3a8f9c")

cam = bpy.data.cameras.new("Cámara")
cam.lens = 34
cam_o = bpy.data.objects.new("Cámara", cam)
cam_o.location = (0, -4.2, 1.25)
cam_o.rotation_euler = (math.radians(91.5), 0, 0)
scene.collection.objects.link(cam_o)
scene.camera = cam_o

world = bpy.data.worlds.new("Mundo")
scene.world = world
world.use_nodes = True
world.node_tree.nodes["Background"].inputs[0].default_value = rgb("#0a1f1b")
world.node_tree.nodes["Background"].inputs[1].default_value = 0.35

scene.render.engine = "CYCLES"
scene.cycles.samples = 24 if DRAFT else 72
scene.cycles.use_denoising = True
scene.render.resolution_x, scene.render.resolution_y = (960, 540) if DRAFT else (2048, 1152)
scene.view_settings.view_transform = "AgX"
scene.view_settings.look = "AgX - Medium High Contrast"
scene.render.image_settings.file_format = "WEBP"
scene.render.image_settings.quality = 90
scene.render.filepath = OUT
bpy.ops.render.render(write_still=True)
