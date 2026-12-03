# Museum 2046: The achievements of humanity

A walkable first-person 3D museum in the browser, built for **La Nuit de l'Info 2026, Sujet 1**. We travelled to 2046, brought humanity's achievements back, and built a museum for today's generation. Four eras: 2006–2015 and 2016–2025 are verified history; 2026–2035 and 2036–2046 are clearly labelled scenarios.

**Stack:** Three.js + Vite, plain JavaScript modules, JSON content, a dependency-free MCP server.

## Quick start
```sh
npm install
npm run dev          # http://127.0.0.1:5173  (game + state bridge)
```
| Command | What it does |
|---|---|
| `npm run dev` | Dev server with hot reload. Also serves `/api/state` for the MCP bridge. |
| `npm run build` | Production build into `dist/`. |
| `npm run preview` | Serves `dist/` plus `/api/state` on :4173 (production-like). |
| `npm run check` | Validates `src/data/*.json` (sources, ids, quiz answers). Run it before every commit. |
| `npm run mcp` | Starts the MCP server over stdio. Set `MUSEUM_URL` if the game isn't on :5173. |

## Play
**WASD** (or ZQSD) walk · **Shift** run · mouse to look (click the scene) · **←/→** turn · **E** interact · **Esc** free the mouse.

1. **Hub:** the welcome rotunda. Era portals are on the north wall, the **Casino du temps** is east, **Info ou Intox** is west.
2. **Era gallery:** read the exhibits, then take the **knowledge check** at the far end.
3. **Pass** to unlock the next era. **Fail** and you choose: retry, explore again (an anomaly appears: *Bug dans la matrice*), or try the casino.
4. **Chrono**, the mascot, guides you (bottom left). You can mute or minimise it.

## Connect an AI assistant (MCP)
With the game open in a browser, add this to your MCP client config (Claude Desktop, Claude Code…):
```json
{ "mcpServers": { "museum-2046": { "command": "node", "args": ["<absolute path>/museum-2046/server/mcp/index.mjs"] } } }
```
Tools: `get_player_location`, `search_museum_information`, `answer_museum_question`, `suggest_next_discovery`.
Test them with `npx @modelcontextprotocol/inspector node server/mcp/index.mjs`.

## Docs
- [CONTRIBUTING.md](CONTRIBUTING.md): **team roles, file ownership and the Git workflow. Read this first.**
- [AGENTS.md](AGENTS.md): rules to give every AI coding agent.
- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md): how the modules connect, with the exact contracts.
- [docs/CHALLENGES.md](docs/CHALLENGES.md): what we built for each défi.
- [docs/DEMO.md](docs/DEMO.md): the demo route and release checklist.
- [docs/ASSET_CREDITS.md](docs/ASSET_CREDITS.md): every external asset, with its licence.
- [tools/blender/README.md](tools/blender/README.md): Blender naming conventions and how to export.
