"""Builds three snowy fir trees and exports them to one GLB.

Run: blender -b --factory-startup -P tools/make_trees.py -- public/assets/trees.glb
"""
import math
import random
import sys

import bpy

GREEN_DARK = (0.012, 0.045, 0.028)
GREEN_TIP = (0.045, 0.12, 0.065)
SNOW = (0.86, 0.91, 0.97)
BARK = (0.09, 0.055, 0.035)


def branch(verts, faces, colors, angle, y0, length, width, droop, snow):
    """A bent, jagged strip with a raised spine, like a fir bough."""
    steps = 4
    start = len(verts)
    ca, sa = math.cos(angle), math.sin(angle)
    reach = 0.9 if snow else 1.0
    for i in range(steps + 1):
        t = i / steps * reach + (0.08 if snow else 0)
        half = width * math.sin(math.pi * min(1, 0.18 + t * 0.82)) * (0.7 if snow else 1)
        half *= random.uniform(0.7, 1.2)
        out = length * t
        z = y0 - droop * length * t * t + (0.045 if snow else 0)
        for side in (-1, 0, 1):
            sag = 0 if side == 0 else -half * 0.45
            jag = 0 if side == 0 else random.uniform(0, 0.12) * length
            x, y = out + jag, side * half
            verts.append((x * ca - y * sa, x * sa + y * ca, z + sag))
            if snow:
                colors.append(SNOW)
            else:
                colors.append(tuple(a + (b - a) * t for a, b in zip(GREEN_DARK, GREEN_TIP)))
    for i in range(steps):
        a = start + i * 3
        faces.append((a, a + 3, a + 4, a + 1))
        faces.append((a + 1, a + 4, a + 5, a + 2))


def tree(name, seed, height, spread):
    random.seed(seed)
    verts, faces, colors = [], [], []
    sides = 7
    for z, r in ((-0.4, 0.13), (height * 0.98, 0.015)):
        for i in range(sides):
            a = i / sides * math.tau
            verts.append((r * math.cos(a), r * math.sin(a), z))
            colors.append(BARK)
    for i in range(sides):
        j = (i + 1) % sides
        faces.append((i, j, sides + j, sides + i))
    tiers = 14
    for tier in range(tiers):
        t = tier / (tiers - 1)
        z = height * (0.14 + 0.84 * t ** 0.92)
        length = spread * (1 - t) ** 0.85 + 0.2
        count = 9 - int(t * 4)
        turn = random.random() * math.tau
        for k in range(count):
            angle = turn + k / count * math.tau + random.uniform(-0.2, 0.2)
            size = length * random.uniform(0.82, 1.12)
            args = (angle, z + random.uniform(-0.06, 0.06), size, size * 0.34, random.uniform(0.4, 0.6))
            branch(verts, faces, colors, *args, snow=False)
            if random.random() < 0.8:
                branch(verts, faces, colors, *args, snow=True)
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(verts, [], faces)
    layer = mesh.color_attributes.new("Color", "FLOAT_COLOR", "POINT")
    for i, c in enumerate(colors):
        layer.data[i].color = (*c, 1)
    mesh.shade_smooth()
    mesh.materials.append(material)
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.scene.collection.objects.link(obj)
    print(name, "faces", len(faces))


for obj in list(bpy.data.objects):
    bpy.data.objects.remove(obj)
material = bpy.data.materials.new("Fir")
material.use_nodes = True
tree("fir_a", 1, 4.6, 1.35)
tree("fir_b", 2, 5.6, 1.45)
tree("fir_c", 3, 3.7, 1.25)
bpy.ops.export_scene.gltf(
    filepath=sys.argv[sys.argv.index("--") + 1],
    export_format="GLB",
    export_vertex_color="ACTIVE",
)
