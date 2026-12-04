# Working together on Museum 2046

5 people, 1 repo, several AI agents. The danger isn't the amount of code: it's **integration conflicts and AI agents rewriting each other's work**. The rules below prevent that.

## Who owns what

| Person | Branch | Owns (may edit) | Delivers |
|---|---|---|---|
| **P1 · Casino / CGI** | `feat/casino` | `src/features/casino/`, `public/assets/casino/` | `mountCasino()`: slot machine with themed symbols, virtual tokens, visible odds |
| **P2 · World / Blender** | `feat/world` | `src/world/`, `tools/blender/`, `public/assets/models/` | Hub + one reusable gallery (GLB), controls, collisions |
| **P3 · Content / Quiz / Info ou Intox** | `feat/content` | `src/data/`, `src/features/quiz/`, `src/features/factcheck/`, `src/ui/exhibitPanel.js` | 12+ sourced exhibits, 3+ questions per era, fact-check rubric |
| **P4 · MCP / Mascot / Matrix** | `feat/ai-mcp-matrix` | `src/features/mascot/`, `src/features/anomalies/`, `src/data/anomalies.json`, `server/mcp/`, `server/stateBridge.mjs` | Chrono the mascot, 3+ anomalies, MCP tools |
| **P5 · Core / Integration** | `feat/integration` | `src/core/`, `src/main.js`, `src/ui/` (except exhibitPanel), `src/styles.css` shared part, `package.json`, `vite.config.js`, `server/index.mjs`, docs | Shared state, progression, wiring, deploy, demo |

**Shared files:**
- `src/styles.css`: add your own section at the bottom, prefixed with your feature name. Don't restyle shared rules.
- `src/core/events.js`: ask P5 to add an event, then use it.
- `docs/ASSET_CREDITS.md`: everyone appends; don't delete other people's lines.

## The contracts (don't change them without P5)
```js
mountCasino({ root, getCoins, eraId, onCasinoResult, onClose })   // onCasinoResult({ won, reward, bet })
mountQuiz({ root, eraId, questions, onQuizResult, onClose })      // onQuizResult({ passed, score, total, eraId })
mountFactCheck({ root, claims, exhibits })                        // assessClaim(text) -> { verdict, score, factors, evidence, uncertainty }
mountMascot({ root, getSnapshot, subscribe, on, EVENTS, setSetting })
getActiveAnomaly(eraId, snapshot) / checkAnomaly(eraId, anomalyId)
```
Features **never** write to `gameStore`. They report results; `src/core/progression.js` decides. Details are in [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## Git workflow
```sh
# (Done: main and the five feat/* branches already exist on GitHub.)
git push -u origin main
for b in feat/casino feat/world feat/content feat/ai-mcp-matrix feat/integration; do git push origin main:$b; done

# Everyone: your own clone (never share one folder between two people or two agents)
git clone https://github.com/AminyxOvich/lanuit-NPCS.git && cd lanuit-NPCS
git switch feat/<yours>
npm install
npm run dev
```
Every 30–45 minutes:
```sh
npm run check && npm run build      # must pass
git add <your files> && git commit -m "feat(casino): themed symbols"
git push
```
Then open a PR into `main`. **P5 merges.** To pick up others' work: `git pull origin main` into your branch.

**Rules:** never push to `main` directly · never force-push a shared branch · no `.env` files, keys or credentials · don't wait until the end to merge · `.blend` files have exactly one owner (they can't be merged; share GLB exports).

## Working with AI agents
- Give every agent [AGENTS.md](AGENTS.md) and tell it **which module it owns**.
- Ask for one deliverable at a time. Bad: *"Build the casino."* Good: *"In `src/features/casino/index.js`, replace the placeholder reels with the MIT HTML5 Slot Machine, keep the `mountCasino` contract, only edit that folder."*
- Review the diff before committing. Never let two agents edit the same file.
- Reuse before creating: First Person Starter Kit (MIT), Bridge Horror House (MIT, interaction ideas), HTML5 Slot Machine (MIT), Kenney (CC0), Quaternius (check each pack). The Grand Gallery has **no licence**, so use it only as a reference and don't copy its code.

## Known gaps (pick these up first)
- **P5 · Hosting (done):** `render.yaml` deploys the game as a Node web service on Render (build: `npm ci && npm run check && npm run build`, start: `node server/index.mjs`, `HOST=0.0.0.0`), so `/api/state` and `/api/commands` work online. Original note:
  **Hosting vs. MCP bridge:** `/api/state` needs a long-running Node process (`npm run preview` / `server/index.mjs`). On static hosting such as Vercel the state POST fails silently and the MCP location tools report "not connected". Either deploy on a Node host (Render, Railway, a VPS) or demo the MCP part against a local run.
- **P4 · MCP action tool (game side done by P5):** the bridge now accepts `POST /api/commands` with `{ action, args }`, and the game polls and runs them. Allowed actions: `go_to_era {eraId}`, `go_to_hub`, `open_exhibit {exhibitId}`, `mascot_say {text ≤ 200 chars}`. The game refuses locked eras and explains why in a toast. **P4 still needs to** add MCP tools in `server/mcp/index.mjs` that POST to `${MUSEUM_URL}/api/commands` (for example `teleport_to_era`, `show_exhibit`).
- **P4 · MCP défi:** the [official page](https://www.nuitdelinfo.com/defis/01a21d6c-59ac-7989-829e-9b1e89e6bf0b) asks for **at least 3 tools, ideally one that acts** on the site rather than only reading. All 4 current tools only read, so add one that acts. For example, `teleport_to_exhibit` or `highlight_exhibit`: the bridge stores a pending command and the game polls `/api/state` for it. Bonus points: an online **HTTP transport** (ours is stdio only), input validation, confirmation before sensitive actions, and prompt-injection protection. Jury criteria: integration with the site, how useful the tools are, security, and the "waouh" effect.
- **P2/P5 · Touch controls (done):** `src/ui/touchControls.js` shows a move pad and an **E** button on touch screens. It presses the same keys as a keyboard, so `playerController.js` is unchanged. Original note:
  **Touch controls:** phones can look (drag) but can't walk yet. Add an on-screen move pad (the old prototype had one); accessibility is part of the subject.
- **P3 · Info ou Intox:** when a claim matches a reviewed reference, the verdict comes from that reference. The rubric score shown next to it can disagree (for example "Misleading" with 64/100). Explain this on screen or reconcile the two.

## Timeline (6h30 after kickoff)
| Time | Result |
|---|---|
| 0:00–0:20 | Repo, branches, everyone runs `npm run dev` |
| 0:20–1:30 | Hub/gallery GLB first pass, casino clone, data, MCP/mascot skeletons |
| 1:30–2:30 | First complete era with interactions merged to main |
| 2:30–3:30 | Casino, quiz, mascot, anomalies connected |
| 3:30–4:15 | MCP + Info ou Intox complete |
| 4:15–5:00 | Full progression through all 4 eras |
| **5:00** | **Feature freeze.** Bugs only. |
| 5:00–6:30 | Testing, deploy, demo rehearsal ([docs/DEMO.md](docs/DEMO.md)) |

If a module isn't working by its deadline, ship the placeholder that's already in the repo. Every feature here already works end to end.
