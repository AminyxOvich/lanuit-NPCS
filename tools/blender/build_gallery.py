# OWNER: Person 2 + Gemini. ONE reusable exhibition gallery -> era-gallery.glb.
# The four eras reuse this model; colours and lighting come from src/data/eras.json ("theme").
# Run: blender --background --python tools/blender/build_gallery.py
# TODO: real display cases, benches, ceiling details, imported props.
import bpy, os

OUT = os.path.join(os.path.dirname(__file__), "..", "..", "public", "assets", "models", "era-gallery.glb")
W, L, HEIGHT, T, CY = 16.0, 30.0, 6.0, 0.4, 60.0  # centre at Blender y=+60 == three.js z=-60

bpy.ops.wm.read_factory_settings(use_empty=True)

def cube(name, loc, dims):
    bpy.ops.mesh.primitive_cube_add(location=loc)
    o = bpy.context.object; o.name = name; o.dimensions = dims
    return o

cube("floor", (0, CY, -0.05), (W, L, 0.1))
for name, loc, dims in [
    ("wall_n", (0, CY + L / 2, HEIGHT / 2), (W, T, HEIGHT)), ("wall_s", (0, CY - L / 2, HEIGHT / 2), (W, T, HEIGHT)),
    ("wall_e", (W / 2, CY, HEIGHT / 2), (T, L, HEIGHT)), ("wall_w", (-W / 2, CY, HEIGHT / 2), (T, L, HEIGHT)),
]:
    cube(name, loc, dims)
    cube("collider_" + name, loc, dims)

# Exhibit slots: alternate left/right walls, entrance -> far end (matches the code's default layout)
for i in range(5):  # Blender y 52, 57, 62, 67, 72 == three.js z -52 … -72 (quiz terminal is at the far end)
    x = 4.5 if i % 2 else -4.5
    bpy.ops.object.empty_add(location=(x, CY - 8 + i * 5, 0))
    bpy.context.object.name = f"slot_exhibit_{i}"

os.makedirs(os.path.dirname(OUT), exist_ok=True)
bpy.ops.export_scene.gltf(filepath=os.path.abspath(OUT), export_format="GLB", export_yup=True, export_apply=True)
print("exported", os.path.abspath(OUT))
