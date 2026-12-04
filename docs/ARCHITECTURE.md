# Architecture

```
            ┌──────────── src/main.js (wiring, P5) ─────────────┐
            │                                                    │
  src/world/ (P2)            src/ui/ (P5)            src/features/* (P1, P3, P4)
  museumScene  ← eras.json   hud, overlay,           casino · quiz · factcheck
  playerController           exhibitPanel            mascot · anomalies
  interactions ─ E key ─┐                                 │ results (callbacks)
  assetLoader ← GLBs    │                                 ▼
                        └────────► bus (core/events.js) ──► core/progression.js ──► core/gameStore.js
                                                                                     │ POST /api/state
                                                                                     ▼
                                                    server/stateBridge.mjs ◄── GET ── server/mcp (P4) ◄── AI assistant
```

## Data flow rules
1. **gameStore is the only state.** Read it with `getSnapshot()` / `subscribe()`. Only `progression.js` and `main.js` write to it.
2. **Features report; progression decides.** For example, the quiz calls `onQuizResult(...)`, `main.js` emits `EVENTS.QUIZ_RESULT`, and `progression.js` unlocks the next era or emits `FAILURE_CHOICES`.
3. **Modules talk through the bus**, not imports. Event names live in `src/core/events.js`.
4. **Overlays** (`openOverlay(name, mount, {title})`) pause movement and free the mouse automatically.

## Progression (the player always has a way forward)
```
Hub ─ portal (E) ─► Era gallery ─ exhibits (E, +XP) ─► Era exit quiz
                                                         ├─ pass ─► next era unlocked (portal lights up)
                                                         └─ fail ─► choices
                                                                     ├─ retry quiz
                                                                     ├─ explore again ─► anomaly placed ─ find it (E) ─► next era unlocked
                                                                     └─ casino ─ win ─► next era unlocked
                                                                                └ lose ─► back to choices
```

## Interactables
Any Three.js object becomes interactive with:
```js
obj.userData.interact = { type: 'exhibit', exhibitId: 'higgs', eraId: '2006-2015', label: 'Read: The Higgs boson' };
```
`main.js` registers one handler per `type`: `portal`, `return`, `exhibit`, `anomaly`, `quiz`, `casino`, `factcheck`. To add a new type, ask P5 to register its handler.

## State shape (`gameStore.getSnapshot()`)
```js
{ sessionId, currentEra: '2006-2015', currentRoom: 'hub'|'gallery', coins: 100, xp: 0,
  unlockedEras: ['2006-2015'], discoveredExhibits: [], discoveredAnomalies: [],
  quizPassed: { [eraId]: true }, failedQuiz: { [eraId]: true }, visits: { [eraId]: n },
  nearbyExhibits: [], settings: { mascotMuted, mascotMinimized, sound } }
```
Methods: `setLocation(era, room)`, `addXP(n)`, `addCoins(n)`, `unlockEra(era)`, `discoverExhibit(id)`, `discoverAnomaly(id)`, `setQuizResult(era, passed)`, `setSetting(k, v)`, `setNearby(ids)`, `reset()`, `subscribe(fn)`.

## Content (`src/data/`)
- `eras.json`: 4 eras, each with a `theme` (wall, floor, accent, light colours) and `exhibits[]`: `{ id, year, title, short, description, category, source, historical, color, symbol }`.
  `historical: false` means it is shown as **SCENARIO**.
- `quizzes.json`: `{ [eraId]: [{ question, answers[], answerIndex, explanation }] }`.
- `factchecks.json`: reference claims for Info ou Intox, `assessment: True | False | Unverified`.
- `anomalies.json`: `{ id, eraId, replacesExhibit, title, description, hint }`.

`npm run check` validates all of these.

## State bridge and AI commands
- `POST /api/state`: the game posts its snapshot (automatic, debounced 250 ms). `GET /api/state[?session=id]`: latest snapshot, read by the MCP server.
- `POST /api/commands` `{ type, payload, sessionId? }`: an AI tool asks the game to act. Whitelisted and validated in `server/stateBridge.mjs`:
  `mascot_say {text, mood}` · `highlight_exhibit {exhibitId}` (Chrono reads these) · `teleport_to_era {eraId}` · `go_to_hub` · `open_exhibit {exhibitId}` (`main.js` reads these). Each reader asks only for its own types with `GET /api/commands?session=<id>&types=a,b`.
- `POST /mcp`: the same MCP tools as `npm run mcp`, over HTTP JSON-RPC (for the online demo).
- The game polls `GET /api/commands?session=<id>` every 1.5 s (`main.js`). It refuses commands that would skip progression (locked eras) and tells the player in a toast. On static hosting the poll stops after 5 failures.
- Deploy on a Node host (`render.yaml`) so both endpoints exist in production.

## Debugging
In dev, `window.museum2046` exposes `{ gameStore, bus, EVENTS, enterEra, goHub, player, camera }`:
```js
museum2046.enterEra('2016-2025')          // jump to an era
museum2046.gameStore.unlockEra('2036-2046')
museum2046.player.teleport(0, 9, 0)       // x, z, yaw
```
Every bus event is logged with `console.debug` in dev.
