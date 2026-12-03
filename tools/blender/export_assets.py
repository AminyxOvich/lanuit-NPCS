# OWNER: Person 2 + Codex. Batch import licensed packs, normalise scale, export optimised GLBs.
# Run: blender --background --python tools/blender/export_assets.py -- <input_dir> [<output_dir>]
# Put downloaded packs in tools/blender/incoming/ (git-ignored is fine). Log every asset in docs/ASSET_CREDITS.md.
import bpy, os, sys

args = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
SRC = os.path.abspath(args[0] if args else os.path.join(os.path.dirname(__file__), "incoming"))
DST = os.path.abspath(args[1] if len(args) > 1 else os.path.join(os.path.dirname(__file__), "..", "..", "public", "assets", "models", "props"))
TARGET_HEIGHT = {}  # e.g. {"column": 7.0, "bench": 0.5} metres, matched by filename prefix

IMPORTERS = {".fbx": bpy.ops.import_scene.fbx, ".obj": bpy.ops.wm.obj_import, ".glb": bpy.ops.import_scene.gltf, ".gltf": bpy.ops.import_scene.gltf}

os.makedirs(DST, exist_ok=True)
for name in sorted(os.listdir(SRC)) if os.path.isdir(SRC) else []:
    ext = os.path.splitext(name)[1].lower()
    if ext not in IMPORTERS:
        continue
    bpy.ops.wm.read_factory_settings(use_empty=True)
    IMPORTERS[ext](filepath=os.path.join(SRC, name))
    objs = [o for o in bpy.context.scene.objects if o.type == "MESH"]
    if not objs:
        continue
    # TODO(Codex): normalise scale with TARGET_HEIGHT, set origin to base, decimate heavy meshes, resize textures to 1K.
    out = os.path.join(DST, os.path.splitext(name)[0] + ".glb")
    bpy.ops.export_scene.gltf(filepath=out, export_format="GLB", export_yup=True, export_apply=True)
    print("exported", out)
