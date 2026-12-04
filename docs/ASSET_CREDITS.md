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
| Era 3 wing (2026–2035): hall with the ECHO hologram and delivery drones, Quantum, Compute & Energy, Biotech & Health and Nanotech rooms; all props, panels and textures | `src/world/era3.js`, `src/world/era3Labs.js`, `src/world/era3Props.js` | drawn in code (this project) | n/a | project |
| Era 3 wall-panel facts (written in our own words, each panel names its source) | `src/world/era3.js` | IEA, Nobel Prize outreach, Google, IBM, Penn Medicine, Ghana News Agency, NeurIPS, arXiv, Google DeepMind, OpenAI | https://www.iea.org/reports/energy-and-ai · https://www.nobelprize.org/ · https://blog.google/technology/research/google-willow-quantum-chip/ · https://newsroom.ibm.com/2025-06-10-IBM-Sets-the-Course-to-Build-Worlds-First-Large-Scale,-Fault-Tolerant-Quantum-Computer-at-New-IBM-Quantum-Data-Center · https://penntoday.upenn.edu/news/penn-medicine-worlds-first-patient-treated-personalized-crispr-gene-editing-therapy-childrens-hospital | cited sources |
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
| Music: Satie, Gymnopédie No. 1, performed by Robin Alciatore (Musopen), MP3 transcode (`public/assets/audio/world/hub-gymnopedie1-alciatore.mp3`) | world: rotunda music | Robin Alciatore / Musopen | https://commons.wikimedia.org/wiki/File:Erik_Satie_-_gymnopedies_-_la_1_ere._lent_et_douloureux.ogg | Public domain |
| Music: Bach, Air, performed by the U.S. Air Force Band, Air Force Strings (`era1-bach-air-usaf-strings.mp3`) | world: era 1 music | United States Air Force Band | https://commons.wikimedia.org/wiki/File:Air_-_Air_Force_Strings_-_United_States_Air_Force_Band.mp3 | Public domain (US government work) |
| Music: Debussy, Clair de lune (Suite bergamasque), performed by Laurens Goedhart (2011), MP3 transcode (`era2-debussy-clair-de-lune.mp3`) | world: era 2 music | Laurens Goedhart | https://commons.wikimedia.org/wiki/File:Clair_de_lune_(Claude_Debussy)_Suite_bergamasque.ogg | Public domain (as tagged on Commons) |
| Music: Kevin MacLeod, "Infinite Perspective", MP3 re-encoded at 128 kbps (`era3-infinite-perspective-macleod.mp3`). Credit: "Infinite Perspective" Kevin MacLeod (incompetech.com), licensed under Creative Commons: By Attribution 4.0, http://creativecommons.org/licenses/by/4.0/ | world: era 3 music | Kevin MacLeod | https://incompetech.filmmusic.io/song/3915-infinite-perspective/ | CC BY 4.0 |
| Music: Satie, Gymnopédie No. 1, performed by Teknopazzo, MP3 transcode (`era4-gymnopedie1-teknopazzo.mp3`) | world: era 4 music | Teknopazzo | https://commons.wikimedia.org/wiki/File:Gymnopedie_No._1..ogg | CC0 |

Current 3D props are procedural (generated in code). Exhibit facts link to their source institutions in `src/data/eras.json`.

Planned sources (check each licence before use):
- HTML5 Slot Machine: MIT. Keep its LICENSE notice in `src/features/casino/`.
- First Person Starter Kit / Bridge Horror House: MIT.
- Kenney: CC0. Quaternius: per-pack licence (QAL or CC0).
- The Grand Gallery: **no licence found**, so reference only; don't copy its code or assets.
| Milky Way night-sky photo (`public/assets/textures/era2/milky-way.webp`) | world: era 2016-2025 curved hall ceiling | unknown (supplied by the integration lead) | to confirm | **to confirm before release** |
