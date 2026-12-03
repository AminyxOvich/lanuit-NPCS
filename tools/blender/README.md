# Blender pipeline (Person 2 + AI agents)

One script per AI agent, never the same file:

| Script | Owner | Output |
|---|---|---|
| `build_hub.py` | Claude | `public/assets/models/museum-hub.glb` |
| `build_gallery.py` | Gemini | `public/assets/models/era-gallery.glb` |
| `export_assets.py` | Codex | normalizes/exports imported packs (Quaternius, Kenney) |

Run headless from the `museum-2046/` folder:

```sh
blender --background --python tools/blender/build_hub.py
blender --background --python tools/blender/build_gallery.py
```

The game picks the GLBs up automatically. If a file is missing, it falls back to the procedural room, so nothing breaks while you work.

## Naming conventions (the game reads these names)

| Object name | Meaning |
|---|---|
| `collider_*` | Invisible wall. Its bounding box blocks the player. Use simple boxes. |
| `spawn` | Empty object: where the player appears in the hub. |
| `slot_exhibit_0`, `slot_exhibit_1`, … | Empty objects: exhibit stands are placed here (gallery). |
| `portal_<eraId>` | Optional marker for the era portal (e.g. `portal_2016-2025`). |

## Coordinates and scale
- 1 Blender unit = 1 metre. Blender Z-up is exported as Y-up (glTF default), so keep the exporter's **+Y Up** setting on.
- **Hub:** the code expects roughly a 24 × 24 m room centred on the origin, with the entrance to the south and the portals on the north wall (Three.js z = −12, which is Blender y = +12).
- **Gallery:** about 16 × 30 m, centred at Three.js z = −60 (Blender y = +60). Exhibits default to x = ±4.5.
- Keep the total under ~10 MB. Apply Decimate on heavy assets and use 1K textures.

## Licences
Record every imported asset in `docs/ASSET_CREDITS.md`: name, author, URL and licence. Kenney is CC0. Check each Quaternius pack's licence. Never commit `.blend` files someone else owns, and don't overwrite another person's scene.
