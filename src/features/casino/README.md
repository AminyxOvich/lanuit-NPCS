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

## Playing at the 3D tables (`table3d/`)
When WebGL works, every game is played in the 3D room itself, not in a panel. You arrive in a
small foyer: the casino's double doors (the museum's own `doubleDoor`, 'casino' theme, from
`src/world/doors.js`) swing open and you walk in. The floor then moves like the museum rooms
(`walker.js`, same speeds as `src/world/playerController.js`): **WASD** (ZQSD on AZERTY) walk,
**Shift** runs, arrows turn, click to look with the mouse (a crosshair shows; **Esc** frees the
cursor), or drag to look. Tables and machines are solid. Near a table, or aiming at it, an
"**E** Play … · **F** face the table" prompt appears: **E** sits you down, **F** turns you to face it.
**1-4** still jump straight to slots, roulette, blackjack, poker. At a table, **Esc** stands you up
(you are put back on your feet in front of it), **Q** recenters the view after you looked around,
**I** shows the history fact card, **M** mutes. The key bar lists every action with its key, and
hovering anything clickable shows a tooltip with what it does and its key (roulette cells show
their payout). Digits use the physical keys, so AZERTY keyboards need no Shift.

| Table | What happens in 3D | Keys |
|---|---|---|
| Slots (`slots3d.js`) | 3 detailed cabinets (pedestal, LED strips, chrome bezel, glass, credit display, button deck, lever, arched topper with chasing bulbs). 5 drum reels really spin and stop on the result; paylines glow on the glass; the jackpot wheel pops out of the topper. | Space spin · ↑↓ bet · ← → machine · A auto ×10 · T turbo · click SPIN / BET / AUTO on the deck |
| Roulette (`roulette3d.js`) | Wooden bowl with ball track and diamonds, rotor with 37 pockets and chrome frets, turret. The ball circles, drops, bounces over the frets and lands in the winning pocket. Chips stack on the printed layout, a dolly marks the number, a board shows the last numbers. Chrono is the croupier. | Space spin / rebet · ↑↓ chip · R B O V L H outside bets · Z X C dozens · digits + Enter straight-up · ⌫ undo · Del clear · click the layout |
| Blackjack (`blackjack3d.js`) | You sit facing Chrono with three regulars (Mia, Theo, Sam) who play their own hands with basic strategy, chat and react (play money, never your tokens). Cards come out of the shoe onto the felt (era deck faces), chips sit in the betting circles, wins are paid from the rack. | Space deal · ↑↓ bet · H hit · S stand · D double · P split |
| Poker (`poker3d.js` around `games/holdem.js`) | Texas Hold'em against Grandma Rosa, Lucky Lou and Ace Nakamura, with tells; Chrono deals. Played at the 3D table: your two cards lie on the felt, names, stacks and chat float over the regulars, the pot is labelled. | ↑↓ buy-in · Space sit · F fold · C check/call · R raise (↑↓ amount, 1-4 presets, Enter confirm, ⌫ back) · Space next hand · O cash out · K coach |

Everything is code-drawn (no new asset files). The 2D panels in `games/` stay as the fallback
when WebGL is not available. Leaving a table mid-round refunds that round's open stake.

## Results
Every finished round calls `onCasinoResult` exactly once with the **net** result:
`net > 0 → { won: true, reward: net, bet }`, `net < 0 → { won: false, reward: 0, bet: loss }`,
push or leaving mid-hand → `{ won: false, reward: 0, bet: 0 }`. While a round runs, its stake is held
locally so it can't be bet twice (the HUD shows it as "+N on the table" next to the balance); the
store only changes through progression.js. A slot payout smaller than the bet is shown as
"Paid 8 on a 10 bet: -2 overall", never as a win.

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
