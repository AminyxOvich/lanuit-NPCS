# Museum 2046: rules for AI coding agents (Claude, Codex, Gemini, Cursor…)

Read this before you touch anything. Humans: read [CONTRIBUTING.md](CONTRIBUTING.md).

You are working in a **shared repository** with 5 developers and several AI agents. Your human has given you **one module**. Stay inside it.

## Hard rules
1. **Edit only the files of your assigned module** (see the ownership table in CONTRIBUTING.md). If something outside it needs to change, stop and tell your human what interface change to ask Person 5 for.
2. **Never edit** `src/core/*`, `src/main.js`, `package.json`, `package-lock.json` or `vite.config.js` unless your human is Person 5.
3. **Never touch `gameStore` from a feature.** Features get callbacks and report results (`onQuizResult`, `onCasinoResult`…). `src/core/progression.js` decides what happens.
4. Do not rewrite the app, change the framework (Vite + Three.js, plain JS modules) or add dependencies without approval.
5. Do not duplicate something that exists. Check `src/core/events.js` (events), `src/ui/overlay.js` (modals) and `src/world/assetLoader.js` (GLB loading) first.
6. **Content honesty:** never invent facts or citations. Exhibits marked `"historical": true` need a real `https` source. Future eras are `"historical": false` and are shown as SCENARIO.
7. No real money anywhere. The casino uses virtual tokens only.
8. Assets: only CC0 or licensed assets; log each one in `docs/ASSET_CREDITS.md`. 3D models go in `public/assets/models/` as GLB, using relative paths.
9. Keep the game running: `npm run build` and `npm run check` must pass before you finish.

## Before finishing, report
- Files created and modified.
- New events or interfaces you need from Person 5.
- How to test it (steps in the game).
- What is incomplete, stated honestly.

## Map of the code
```
src/main.js                  wiring (Person 5)
src/core/                    events bus, gameStore, progression rules, config (Person 5)
src/world/                   Three.js scene, player controls, raycast interactions, GLB loader (Person 2)
src/ui/                      HUD, overlay host, exhibit panel (Person 5)
src/features/casino/         mountCasino()      (Person 1)
src/features/quiz/           mountQuiz()        (Person 3)
src/features/factcheck/      mountFactCheck()   (Person 3)
src/features/mascot/         mountMascot()      (Person 4)
src/features/anomalies/      getActiveAnomaly() / checkAnomaly() (Person 4)
src/data/*.json              content (Person 3)
server/mcp/                  MCP server (Person 4)
server/stateBridge.mjs       browser -> MCP state bridge (Person 4 + 5)
tools/blender/               Blender scripts (Person 2 + AI)
```
Each feature file starts with a `CONTRACT` comment. Keep that signature.
