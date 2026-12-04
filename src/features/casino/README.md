# Casino du temps (Person 1)

`mountCasino({ root, getCoins, eraId, onCasinoResult, onClose })`, contract unchanged.

A 3D casino floor (Three.js) opens in the shared overlay, made full screen. Click a slot cabinet,
the roulette table, the blackjack table or the poker table (or use the dock) to play.

| Game | Details |
|---|---|
| Slots | 5 reels × 3 rows, 10 lines. 3 original themes: **Savanna Fortune** (4-tier jackpot wheel with a growing Mega pool), **Sands of the Pharaoh** (8 free spins, wins ×3), **Moonlight Howl** (expanding moon wilds + free spins). Paytable button shows every payout. |
| Roulette | European single zero: numbers, colours, odd/even, halves, dozens, columns. Undo / clear / rebet. |
| Blackjack | 6-deck shoe, dealer stands on 17, blackjack pays 3:2, double down, split one pair (split aces get one card; 21 after a split pays 1:1). |
| Video poker | Jacks or Better, hold and draw, full paytable shown. |

**Era skins** follow `eraId`: 2006–2015 *Velvet Vegas*, 2016–2025 *Neon Mobile*, 2026–2035 *Holo Lounge*,
2036–2046 *Quantum Garden* (room lights, materials, props, UI, card backs and sounds all change). The player
can preview the skins of earlier eras from the dock; later ones stay locked.

**History facts** appear beside each game (source: CasinoWow history of online casino games). Facts for
2026–2046 are labelled *Scenario*.

## Results
Every finished round calls `onCasinoResult` exactly once with the **net** result:
`net > 0 → { won: true, reward: net, bet }`, `net < 0 → { won: false, reward: 0, bet: loss }`,
push or leaving mid-hand → `{ won: false, reward: 0, bet: 0 }`. While a round runs, its stake is held
locally so it can't be bet twice; the store only changes through progression.js.

## Assets in use (CC-BY 4.0, credited in docs/ASSET_CREDITS.md and in the casino panel)
- Cards: Oxygen3D "Game Ready Playing Card Asset Pack", cut into 4 sprite sheets in `public/assets/casino/cards/`
  (simple → 2006-2015, anime → 2016-2025, cyberpunk → 2026-2035, fantasy → 2036-2046). Used by blackjack,
  video poker and the cards lying on the 3D tables. If a sheet fails to load, the CSS-drawn cards are used.
- Poker table: Pieter Ferreira "Poker Table", `public/assets/models/casino_poker_table.glb`.

## XP (optional, needs Person 5)
`mountCasino` also accepts `onCasinoXP({ xp, game, net })`, called after every real round:
1 XP per 10 tokens bet (minimum 1) + 1 XP per 10 tokens won. Refunds and practice rounds give none.
The casino HUD shows the XP earned this visit when the hook is passed. To make it count, Person 5 adds
one line to `openCasino()` in `src/main.js`:

```js
onCasinoXP: ({ xp }) => gameStore.addXP(xp),
```

## Out of tokens
When the real balance can't cover the minimum bet, the casino offers: back to the museum (exhibits,
quizzes, anomalies) or a **practice table** with 200 play chips. Practice rounds never call
`onCasinoResult` or `onCasinoXP`, so the real game state is never touched. "Practice ✕" in the HUD
returns to real tokens.

## Optional models
Put any of these in `public/assets/models/` (loaded with the shared `assetLoader`) and they replace the
code-drawn object: `casino_slot_machine.glb`, `casino_roulette_table.glb`, `casino_blackjack_table.glb`,
`casino_poker_table.glb`. Credit them in `docs/ASSET_CREDITS.md`.

## Tests
`node --test src/features/casino/tests/casino.test.js` (economy mapping, poker ranking, blackjack values,
roulette payouts, slot return-to-player between 60% and 115%).
