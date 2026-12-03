# OWNER: Person 2 + Claude. Generates the museum hub and exports museum-hub.glb.
# Run: blender --background --python tools/blender/build_hub.py
# Minimal working starting point. TODO: monumental entrance, dome, stairs, imported columns (Quaternius/Kenney).
import bpy, math, os

OUT = os.path.join(os.path.dirname(__file__), "..", "..", "public", "assets", "models", "museum-hub.glb")
SIZE, HEIGHT, T = 24.0, 9.0, 0.4

bpy.ops.wm.read_factory_settings(use_empty=True)

def mat(name, rgb):
    m = bpy.data.materials.new(name); m.use_nodes = True
    m.node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value = (*rgb, 1)
    return m

STONE, FLOOR = mat("stone", (0.85, 0.79, 0.69)), mat("floor", (0.54, 0.48, 0.40))

def cube(name, loc, dims, material=None):
    bpy.ops.mesh.primitive_cube_add(location=loc)
    o = bpy.context.object; o.name = name; o.dimensions = dims
    if material: o.data.materials.append(material)
    return o

# Floor (Blender is Z-up; the glTF exporter converts to Y-up)
cube("floor", (0, 0, -0.05), (SIZE, SIZE, 0.1), FLOOR)
h = SIZE / 2
for name, loc, dims in [
    ("wall_n", (0, h, HEIGHT / 2), (SIZE, T, HEIGHT)), ("wall_s", (0, -h, HEIGHT / 2), (SIZE, T, HEIGHT)),
    ("wall_e", (h, 0, HEIGHT / 2), (T, SIZE, HEIGHT)), ("wall_w", (-h, 0, HEIGHT / 2), (T, SIZE, HEIGHT)),
]:
    cube(name, loc, dims, STONE)
    cube("collider_" + name, loc, dims)  # invisible in game; used for collision

# Rotunda pillars
for i in range(8):
    a = (i + 0.5) / 8 * math.tau
    x, y = math.cos(a) * 6, math.sin(a) * 6
    bpy.ops.mesh.primitive_cylinder_add(radius=0.4, depth=7, location=(x, y, 3.5))
    bpy.context.object.name = f"pillar_{i}"; bpy.context.object.data.materials.append(STONE)
    cube(f"collider_pillar_{i}", (x, y, 3.5), (0.8, 0.8, 7))

bpy.ops.object.empty_add(location=(0, -9, 0)); bpy.context.object.name = "spawn"  # Blender -y == three.js +z (south)

os.makedirs(os.path.dirname(OUT), exist_ok=True)
bpy.ops.export_scene.gltf(filepath=os.path.abspath(OUT), export_format="GLB", export_yup=True, export_apply=True)
print("exported", os.path.abspath(OUT))
