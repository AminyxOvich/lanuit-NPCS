# Challenges (défis) — what we implemented

Sujet 1: **Musée 2046**: a museum of humanity's achievements, with guided tours, themed halls, accessibility, and verified history kept separate from imagined futures.

| Défi | Where | What to show the jury | Status |
|---|---|---|---|
| **IA qu'à demander (MCP)** | `server/mcp/`, `server/stateBridge.mjs` | An AI assistant calls `get_player_location` while someone plays, then `answer_museum_question` and `suggest_next_discovery` | Foundation working |
| **All in sur l'expérience utilisateur (CGI)**: casino mechanics | `src/features/casino/` | Casino du temps: virtual tokens, visible odds, a result that feeds progression | Placeholder slot; P1 replaces it |
| **Info ou intox ? Les maths et l'IA à l'épreuve** | `src/features/factcheck/` | Paste a claim and get a verdict, a weighted rubric, evidence with real sources, and an uncertainty level | Foundation working |
| **Bug dans la matrice** | `src/features/anomalies/`, `src/data/anomalies.json` | Fail a quiz, explore again, find the object from the future, and the next era unlocks | 1 anomaly per era |
| **Faire revenir une mascotte d'antan** | `src/features/mascot/` | Chrono welcomes, explains controls, gives hints for the current era, reacts to quiz and anomaly results, and can be muted or minimised | Foundation working |
| **Copilote Responsable** | process | How we used AI responsibly: AGENTS.md, file ownership, human review, no invented sources | Docs |
| **Enregistrer les erreurs à plusieurs niveaux** (if kept) | `src/core/events.js`, `src/ui/overlay.js` | Errors are caught per module and logged per layer | To extend |

Before submitting, check each défi's official page for extra submission instructions.
