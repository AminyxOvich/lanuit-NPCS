// Slot machine maths: themes, reel strips, paylines and win evaluation.
// Pure functions (no DOM) so they can be unit-tested and simulated in Node.
//
// The three themes are ORIGINAL machines inspired by classic genres:
//   savanna  - safari animals with a 4-tier progressive jackpot wheel
//   pharaoh  - ancient Egypt with tripled free spins
//   howl     - wolves under a full moon with expanding wild reels

export const ROWS = 3;
export const REELS = 5;

export const PAYLINES = [
  [1, 1, 1, 1, 1], [0, 0, 0, 0, 0], [2, 2, 2, 2, 2], [0, 1, 2, 1, 0], [2, 1, 0, 1, 2],
  [0, 0, 1, 2, 2], [2, 2, 1, 0, 0], [1, 0, 0, 0, 1], [1, 2, 2, 2, 1], [1, 0, 1, 2, 1],
];

// pays = multiples of the LINE bet (scaled per theme by payScale; RTP tuned by tests/slots.test.js)
// for 3, 4, 5 in a row.
const base = (high, m1, m2, m3) => [
  { id: 'H', glyph: high, pays: [25, 100, 400], weight: 3 },
  { id: 'M1', glyph: m1, pays: [15, 50, 200], weight: 4 },
  { id: 'M2', glyph: m2, pays: [12, 40, 150], weight: 5 },
  { id: 'M3', glyph: m3, pays: [10, 30, 100], weight: 6 },
  { id: 'A', glyph: 'A', pays: [6, 20, 60], weight: 8, letter: true },
  { id: 'K', glyph: 'K', pays: [5, 15, 50], weight: 9, letter: true },
  { id: 'Q', glyph: 'Q', pays: [4, 12, 40], weight: 10, letter: true },
  { id: 'J', glyph: 'J', pays: [3, 10, 30], weight: 11, letter: true },
];

export const THEMES = {
  savanna: {
    id: 'savanna',
    name: 'Savanna Fortune',
    blurb: '3 sunset scatters spin the Jackpot Wheel: Mini, Minor, Major or the growing Mega jackpot.',
    symbols: [
      { id: 'W', glyph: '🦁', label: 'WILD', wild: true, pays: [50, 200, 1000], weight: 2 },
      { id: 'S', glyph: '🌅', label: 'SCATTER', scatter: true, pays: [0, 0, 0], weight: 2 },
      ...base('🐘', '🦒', '🦓', '🦏'),
    ],
    feature: 'jackpotWheel',
    payScale: 1.9,
  },
  pharaoh: {
    id: 'pharaoh',
    name: 'Sands of the Pharaoh',
    blurb: '3 pyramid scatters award 8 free spins where every win is tripled.',
    symbols: [
      { id: 'W', glyph: '👑', label: 'WILD', wild: true, pays: [50, 200, 1000], weight: 2 },
      { id: 'S', glyph: '🔺', label: 'SCATTER', scatter: true, pays: [2, 5, 20], weight: 2 },
      ...base('🐍', '🪲', '👁️', '🏺'),
    ],
    feature: 'freeSpinsX3',
    payScale: 2.1,
  },
  howl: {
    id: 'howl',
    name: 'Moonlight Howl',
    blurb: 'Full-moon wilds on reels 2–4 expand to fill the reel. 3 pine scatters give 6 free spins.',
    symbols: [
      { id: 'W', glyph: '🌕', label: 'WILD', wild: true, pays: [50, 200, 1000], weight: 2 },
      { id: 'S', glyph: '🌲', label: 'SCATTER', scatter: true, pays: [1, 4, 15], weight: 2 },
      ...base('🐺', '🦅', '🐻', '🦬'),
    ],
    feature: 'expandingWilds',
    payScale: 1.3,
  },
};

export const JACKPOTS = {
  mini: { name: 'Mini', mult: 5, weight: 60 },
  minor: { name: 'Minor', mult: 20, weight: 28 },
  major: { name: 'Major', mult: 75, weight: 10 },
  mega: { name: 'Mega', mult: 0, weight: 2 }, // pays the progressive pool
};
export const MEGA_SEED = 2000;
export const MEGA_CONTRIBUTION = 0.1; // 10% of every Savanna bet grows the Mega pool

export function pickSymbol(theme, rng = Math.random) {
  const syms = theme.symbols;
  const total = syms.reduce((s, x) => s + x.weight, 0);
  let r = rng() * total;
  for (const s of syms) if ((r -= s.weight) < 0) return s;
  return syms[syms.length - 1];
}

/** grid[reel][row] */
export function spinGrid(theme, rng = Math.random) {
  return Array.from({ length: REELS }, () => Array.from({ length: ROWS }, () => pickSymbol(theme, rng)));
}

/** Howl feature: a wild on reels 2-4 fills its whole reel. Returns list of expanded reels. */
export function expandWilds(theme, grid) {
  const expanded = [];
  if (theme.feature !== 'expandingWilds') return expanded;
  const wild = theme.symbols.find((s) => s.wild);
  for (let r = 1; r <= 3; r++) {
    if (grid[r].some((s) => s.wild)) {
      grid[r] = [wild, wild, wild];
      expanded.push(r);
    }
  }
  return expanded;
}

/**
 * Evaluate a grid. Returns { lineWins:[{line, symbol, count, win, cells}], scatterCount,
 * scatterWin, total } where wins are in coins for the given total bet.
 */
export function evaluate(theme, grid, totalBet) {
  const lineBet = (totalBet / PAYLINES.length) * (theme.payScale || 1);
  const lineWins = [];
  PAYLINES.forEach((line, li) => {
    const cells = line.map((row, reel) => grid[reel][row]);
    // the paying symbol is the first non-wild (or wild if all wild)
    let target = cells.find((s) => !s.wild) || cells[0];
    if (target.scatter) return;
    let count = 0;
    for (const s of cells) {
      if (s.id === target.id || (s.wild && !target.scatter)) count++;
      else break;
    }
    // compare with paying only the leading wilds as wild symbol
    let wildCount = 0;
    for (const s of cells) { if (s.wild) wildCount++; else break; }
    const wildSym = theme.symbols.find((s) => s.wild);
    const payFor = (sym, n) => (n >= 3 ? sym.pays[n - 3] * lineBet : 0);
    let win = payFor(target, count);
    let symbol = target;
    if (wildCount >= 3 && payFor(wildSym, wildCount) > win) {
      win = payFor(wildSym, wildCount);
      symbol = wildSym;
      count = wildCount;
    }
    if (win > 0) lineWins.push({ line: li, symbol: symbol.id, count, win, cells: line.slice(0, count).map((row, reel) => [reel, row]) });
  });
  const scatterCells = [];
  grid.forEach((col, reel) => col.forEach((s, row) => s.scatter && scatterCells.push([reel, row])));
  const scatterCount = scatterCells.length;
  const scatterSym = theme.symbols.find((s) => s.scatter);
  const scatterWin = scatterCount >= 3 ? scatterSym.pays[Math.min(scatterCount, 5) - 3] * totalBet : 0;
  const total = lineWins.reduce((s, w) => s + w.win, 0) + scatterWin;
  return { lineWins, scatterCount, scatterCells, scatterWin, total, triggered: scatterCount >= 3 };
}

export function pickJackpot(rng = Math.random) {
  const entries = Object.entries(JACKPOTS);
  const total = entries.reduce((s, [, j]) => s + j.weight, 0);
  let r = rng() * total;
  for (const [id, j] of entries) if ((r -= j.weight) < 0) return id;
  return 'mini';
}
