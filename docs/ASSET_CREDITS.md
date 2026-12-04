# Asset & code credits

Add a row for **every** external model, texture, sound, font or code snippet **when you add it**, not at the end.

| Asset / code | Used in | Author | Source URL | Licence |
|---|---|---|---|---|
| three.js | whole app | three.js authors | https://github.com/mrdoob/three.js | MIT |
| Vite | build | Vite contributors | https://github.com/vitejs/vite | MIT |
| Casino 3D room, cards, reels, wheels | `src/features/casino/` | drawn in code (this project) | n/a | project |
| Casino sound effects | `src/features/casino/audio.js` | synthesized with Web Audio (this project) | n/a | project |
| Casino slot symbols | `src/features/casino/games/slotMath.js` | Unicode emoji, rendered by the player's system font | n/a | n/a |
| Playing cards: "GAME READY PLAYING CARD ASSET PACK" (4 decks, cut into sprite sheets `public/assets/casino/cards/*.webp`: simple = 2006-2015, anime = 2016-2025, cyberpunk = 2026-2035, fantasy = 2036-2046) | `src/features/casino/` (card games + cards on the 3D tables) | Oxygen3D | https://sketchfab.com/3d-models/game-ready-playing-card-asset-pack-892c388e0e3e494c959205ebb12e8d2d | CC-BY 4.0 |
| "Poker Table" model (`public/assets/models/casino_poker_table.glb`) | casino 3D room | Pieter Ferreira (Badboy17Aiden) | https://sketchfab.com/3d-models/poker-table-a48473a5ae7c437496a7aa388f8c458b | CC-BY 4.0 |
| Casino history facts (written in our own words) | `src/features/casino/facts.js` | CasinoWow | https://www.casinowow.com/history-of-casino-games-2020 | cited source |
| Fancy Picture Frame 01 (model, 1k, packed to GLB) | world: gold frames (hub signs, exhibit plaques) | Poly Haven | https://polyhaven.com/a/fancy_picture_frame_01 | CC0 |
| Chandelier 01 (model, 1k, packed to GLB) | world: hub rotunda + classical galleries | Poly Haven | https://polyhaven.com/a/Chandelier_01 | CC0 |
| Marble Bust 01 (model, 1k, packed to GLB) | world: hub pedestals | Poly Haven | https://polyhaven.com/a/marble_bust_01 | CC0 |
| Antique Ceramic Vase 01 (model, 1k, packed to GLB) | world: hub pedestals | Poly Haven | https://polyhaven.com/a/antique_ceramic_vase_01 | CC0 |
| Marble 01 (texture 1k: diff/nor_gl/rough) | world: columns, trims, pedestals | Poly Haven | https://polyhaven.com/a/marble_01 | CC0 |
| Marble Tiles (texture 1k: diff/nor_gl/rough) | world: hub + era 2 floors | Poly Haven | https://polyhaven.com/a/marble_tiles | CC0 |
| White Plaster 02 (texture 1k: diff/nor_gl/rough) | world: walls, dome, ceilings | Poly Haven | https://polyhaven.com/a/white_plaster_02 | CC0 |
| Herringbone Parquet (texture 1k: diff/nor_gl/rough) | world: era 1 floor | Poly Haven | https://polyhaven.com/a/herringbone_parquet | CC0 |
| Terrazzo Tiles (texture 1k: diff/nor_gl/rough) | world: SCENARIO era floors | Poly Haven | https://polyhaven.com/a/terrazzo_tiles | CC0 |
| Concrete Wall 008 (texture 1k: diff/nor_gl/rough) | world: SCENARIO era walls | Poly Haven | https://polyhaven.com/a/concrete_wall_008 | CC0 |

Current 3D props are procedural (generated in code). Exhibit facts link to their source institutions in `src/data/eras.json`.

Planned sources (check each licence before use):
- HTML5 Slot Machine: MIT. Keep its LICENSE notice in `src/features/casino/`.
- First Person Starter Kit / Bridge Horror House: MIT.
- Kenney: CC0. Quaternius: per-pack licence (QAL or CC0).
- The Grand Gallery: **no licence found**, so reference only; don't copy its code or assets.
