# Challenges (défis) — what we implemented

Sujet 1: **Musée 2046**: a museum of humanity's achievements, with guided tours, themed halls, accessibility, and verified history kept separate from imagined futures.

The game loop that ties the défis together: a first-person visitor starts in the hub (Chrono explains the challenge), walks through one era at a time, and takes a knowledge check to unlock the next era. Failing it opens three ways forward: **retry** (a new round: questions and answers are shuffled), **explore the era again** (Bug dans la matrice), or **the casino** (a win unlocks the next era, a loss sends you back to the choices).

Statuses were checked in the running game on `main`. The MCP was checked against a live session and the other défis on a fresh save.

| Défi | Where | What to show the jury | Status |
|---|---|---|---|
| **IA qu'à demander (MCP)** | `server/mcp/`, `server/stateBridge.mjs` | While someone plays, an AI assistant calls `get_player_location` (era, room, nearby exhibits, coins, XP), then `answer_museum_question` and `suggest_next_discovery`. Also: `search_museum_information`, `send_mascot_message`, `navigate_visitor` (both ask for confirmation). | ✅ Working (stdio `npm run mcp` + HTTP `/mcp`) |
| **All in sur l'expérience utilisateur (CGI)**: casino mechanics | `src/features/casino/` | Walk through the rotunda door into Casino du Temps, themed per era (e.g. 2016–2025 "Neon Mobile"): slots, roulette, blackjack, Texas Hold'em, video poker on 3D tables, virtual tokens only, visible odds. After a failed quiz, a win unlocks the next era. | ✅ Working |
| **Info ou intox ? Les maths et l'IA à l'épreuve** | `src/features/factcheck/` | Paste a claim, get a verdict (supported / misleading / insufficient), a transparent weighted rubric, evidence from our sourced exhibits and an uncertainty level. Try "The Higgs boson was discovered in 2012 at CERN" (supported), "… in 1999" (misleading: wrong date), "Humans will live on Mars in 2040" (insufficient: the future can't be verified). | ✅ Working |
| **Bug dans la matrice** | `src/features/anomalies/`, `src/data/anomalies.json` | Fail the quiz, choose "Explore the era again". The era reloads with an object from the future, e.g. a 2038 foldable phone in the 2006–2015 gallery. Inspect it with E and the next era unlocks. | ✅ Working, 8 anomalies (2 per era) |
| **Faire revenir une mascotte d'antan** | `src/features/mascot/`, `src/world/guide.js` | Chrono, a hologram from 2046, welcomes visitors on the hub plinth, explains controls, gives hints for the current era, and reacts to quiz and anomaly results. In a gallery, press E to call him: he follows you from room to room. Aim at him and press E to talk. He can be muted or minimised. | ✅ Working |
| **Copilote Responsable** | process | How we used AI responsibly: AGENTS.md, file ownership, human review, no invented sources | Docs |
| **Enregistrer les erreurs à plusieurs niveaux** (if kept) | `src/core/events.js`, `src/ui/overlay.js` | Errors are caught per module and logged per layer | ⚠️ Partial, to extend |

## Known gaps (stated honestly)
- **Era domains:** each era has 3 exhibits (science, space, health, environment, technology). Entertainment, movies, music, sports, economy and major events are not exhibits yet. Era 3 also has sourced wall panels.
- **Music:** each place plays a public-domain / CC0 / CC BY recording (see `docs/ASSET_CREDITS.md`), not era hits, which would need licences.
- **Era 2 ceiling photo:** source and licence still to confirm in `docs/ASSET_CREDITS.md`.

Before submitting, check each défi's official page for extra submission instructions.
