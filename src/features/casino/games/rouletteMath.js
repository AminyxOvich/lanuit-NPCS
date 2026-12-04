// European roulette (single zero). Pure logic, testable in Node.

export const WHEEL_ORDER = [0, 32, 15, 19, 4, 21, 2, 25, 17, 34, 6, 27, 13, 36, 11, 30, 8, 23, 10, 5, 24, 16, 33, 1, 20, 14, 31, 9, 22, 18, 29, 7, 28, 12, 35, 3, 26];
export const RED = new Set([1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36]);
export const colorOf = (n) => (n === 0 ? 'green' : RED.has(n) ? 'red' : 'black');

// Each bet type: which numbers win and the payout ratio (x:1).
export const BET_TYPES = {
  straight: { ratio: 35, wins: (n, v) => n === v },
  red: { ratio: 1, wins: (n) => colorOf(n) === 'red' },
  black: { ratio: 1, wins: (n) => colorOf(n) === 'black' },
  odd: { ratio: 1, wins: (n) => n !== 0 && n % 2 === 1 },
  even: { ratio: 1, wins: (n) => n !== 0 && n % 2 === 0 },
  low: { ratio: 1, wins: (n) => n >= 1 && n <= 18 },
  high: { ratio: 1, wins: (n) => n >= 19 },
  dozen: { ratio: 2, wins: (n, v) => n !== 0 && Math.ceil(n / 12) === v },
  column: { ratio: 2, wins: (n, v) => n !== 0 && ((n - 1) % 3) + 1 === v },
};

export const betKey = (type, value) => (value === undefined ? type : `${type}:${value}`);
export function parseKey(key) {
  const [type, v] = key.split(':');
  return { type, value: v === undefined ? undefined : Number(v) };
}

/** bets: { key: amount }. Returns total payout (stake included) for winning number n. */
export function payout(bets, n) {
  let total = 0;
  for (const [key, amount] of Object.entries(bets)) {
    const { type, value } = parseKey(key);
    const t = BET_TYPES[type];
    if (t && t.wins(n, value)) total += amount * (t.ratio + 1);
  }
  return total;
}

export const spinNumber = (rng = Math.random) => Math.floor(rng() * 37);
