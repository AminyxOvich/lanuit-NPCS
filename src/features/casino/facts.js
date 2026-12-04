// Short history facts shown in the casino, written in our own words.
// Verified facts: summarised from CasinoWow, "The history of online casino games
// from 1990 to 2020" (https://www.casinowow.com/history-of-casino-games-2020).
// Eras 3 and 4 are in the future: those entries are marked speculative and the UI
// labels them "Scenario" (same wording as the museum's non-historical exhibits).

const SRC = 'https://www.casinowow.com/history-of-casino-games-2020';

const f = (year, text, speculative = false) => ({ year, text, speculative, source: speculative ? null : SRC });

export const FACTS = {
  slots: {
    1: [
      f(1996, 'WMS released "Reel ’Em", the first video slot whose bonus round opened on a second screen. Today almost every slot does this.'),
      f(1998, 'Microgaming’s Cash Splash was the first online progressive jackpot: every bet fed one shared, growing prize.'),
      f(2006, 'A safari-themed progressive network with four jackpot tiers became the most popular jackpot network online, then launched as a stand-alone slot.'),
      f(2009, 'A Valentine’s Day slot introduced "243 ways to win": no fixed paylines, any left-to-right match pays. It became a standard mechanic.'),
      f(2015, 'A UK player won over £13.2 million on an online progressive slot, earning a Guinness World Record for the largest online slot jackpot.'),
    ],
    2: [
      f(2016, 'Studios rebuilt their desktop hits for phones. Even non-progressive slots now offered top wins around 10,000× the stake.'),
      f(2018, 'Big Time Gaming’s Extra Chilli spread the "Megaways" engine, where the number of symbols per reel changes every spin.'),
      f(2020, 'More than 5,000 online casino games existed, and some non-progressive slots advertised maximum wins above 100,000× the stake.'),
    ],
    3: [
      f(2029, 'Slot cabinets become holograms you can walk around, and reels are rendered in mixed-reality headsets.', true),
      f(2032, 'Jackpots are verified on public ledgers so any player can audit that the random draw was fair.', true),
    ],
    4: [
      f(2040, 'Quantum random-number generators replace software RNGs, making every spin physically unpredictable.', true),
      f(2045, 'Museums display the last physical slot machines as relics of the "lever era".', true),
    ],
  },
  roulette: {
    1: [
      f(1995, 'Roulette was among the first games offered at The Gaming Club, one of the earliest online casinos, alongside blackjack, craps and video poker.'),
      f(2004, 'Live Roulette was born in the UK, streaming a real wheel to players at home.'),
      f(2007, 'The UK Gambling Act came into force, legalising and regulating online casinos there.'),
    ],
    2: [
      f(2013, 'NetEnt launched live casino tables with operators, including mobile versions: a real croupier spinning a real wheel on your phone.'),
      f(2020, 'Live casino became a category of its own, with one studio, Evolution, dominating the market.'),
    ],
    3: [
      f(2030, 'Shared virtual roulette rooms seat players from every continent around one holographic wheel.', true),
    ],
    4: [
      f(2042, 'The "wheel" is a simulated physics model streamed from a quantum computer, so the ball truly has no memory.', true),
    ],
  },
  blackjack: {
    1: [
      f(1990, 'When Colorado legalised gaming in its old mining towns, only slots, blackjack and poker were allowed, with a $5 betting limit.'),
      f(1991, 'Missouri’s first riverboat casinos could only offer games of skill such as blackjack, so no slot machines at all.'),
      f(2001, 'Playtech launched the first live dealer casino. Internet speeds were still too slow for it to really take off.'),
    ],
    2: [
      f(2013, 'Juniper Research estimated that more than $10 billion was wagered on mobile devices in a single year.'),
      f(2014, 'Bitcoin arrived in online gambling, and players could pay for blackjack and other games in cryptocurrency.'),
    ],
    3: [
      f(2031, 'AI dealers adapt their pace and table talk to each player, and explain the odds of every decision.', true),
    ],
    4: [
      f(2044, 'Neural interfaces let players "hit" or "stand" by thought alone, so regulators require a confirmation gesture.', true),
    ],
  },
  poker: {
    1: [
      f(1991, 'Louisiana legalised video draw poker machines, the ancestor of the game on this table.'),
      f(1994, 'Bally’s Game Maker put several games on one touchscreen cabinet. Video poker and video blackjack were the most played.'),
      f(1998, 'Planet Poker opened as the first online poker room and offered the first online Texas Hold’em.'),
      f(2003, 'The "poker boom": online poker player numbers doubled every year until around 2007.'),
    ],
    2: [
      f(2017, 'Free-to-play social casino apps grew big enough that slot makers bought mobile game studios to reach those players.'),
      f(2020, 'Game-show style live titles mixed poker-like bonus rounds with TV entertainment, with top prizes of 5,000× the stake.'),
    ],
    3: [
      f(2028, 'Poker tournaments run inside shared VR rooms, where your avatar’s "tells" are generated, not real.', true),
    ],
    4: [
      f(2046, 'Poker AI is so strong that human-only tables need a certified "no-assist" badge.', true),
    ],
  },
  casino: {
    1: [
      f(1994, 'Antigua and Barbuda passed the Free Trade and Processing Act, which let online casinos get licences for the first time.'),
      f(1996, 'InterCasino became the first online casino to accept real-money wagers.'),
      f(2003, 'eCOGRA was founded to set fair-play and player-protection standards for online casinos.'),
    ],
    2: [
      f(2012, 'Mobile casinos opened on iOS, Android and Windows phones.'),
      f(2014, 'Some studios even built slot games for wearable devices such as smartwatches.'),
    ],
    3: [f(2027, 'Casino floors double as museums, teaching odds and probability as you play.', true)],
    4: [f(2046, 'Virtual coins earned in games are spent on knowledge, not luxury: exactly what this museum does.', true)],
  },
};

/** Pick a random fact for a game in an era (falls back to earlier eras). */
export function randomFact(game, era) {
  const byEra = FACTS[game] || FACTS.casino;
  let list = byEra[era];
  for (let e = era; (!list || !list.length) && e > 0; e--) list = byEra[e];
  list = list && list.length ? list : FACTS.casino[1];
  return list[Math.floor(Math.random() * list.length)];
}

export const FACT_SOURCE = SRC;
