# Asset & code credits

Add a row for **every** external model, texture, sound, font or code snippet **when you add it**, not at the end.

| Asset / code | Used in | Author | Source URL | Licence |
|---|---|---|---|---|
| three.js | whole app | three.js authors | https://github.com/mrdoob/three.js | MIT |
| Vite | build | Vite contributors | https://github.com/vitejs/vite | MIT |
| Casino 3D room, cards, reels, wheels | `src/features/casino/` | drawn in code (this project) | n/a | project |
| Casino sound effects | `src/features/casino/audio.js` | synthesized with Web Audio (this project) | n/a | project |
| Casino slot symbols | `src/features/casino/games/slotMath.js` | Unicode emoji, rendered by the player's system font | n/a | n/a |
| Casino history facts (written in our own words) | `src/features/casino/facts.js` | CasinoWow | https://www.casinowow.com/history-of-casino-games-2020 | cited source |

Current 3D props are procedural (generated in code). Exhibit facts link to their source institutions in `src/data/eras.json`.

Planned sources (check each licence before use):
- HTML5 Slot Machine: MIT. Keep its LICENSE notice in `src/features/casino/`.
- First Person Starter Kit / Bridge Horror House: MIT.
- Kenney: CC0. Quaternius: per-pack licence (QAL or CC0).
- The Grand Gallery: **no licence found**, so reference only; don't copy its code or assets.
