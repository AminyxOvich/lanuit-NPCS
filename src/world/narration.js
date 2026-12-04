// OWNER: Person 2 (world).
// The museum guide's script, built only from src/data/eras.json (titles, summaries, exhibit
// descriptions) plus room directions and ESA-sourced Comet Room lines (see cometRoom.js).
// Pure functions: used by the game AND by tools/narration/ to pre-record every sentence with
// Kokoro TTS. If a sentence changes and has no recording yet, the game falls back to the
// browser's voice for that sentence.

export const spoken = (t) => String(t).replace(/(\d{4})\s*[–-]\s*(\d{4})/g, '$1 to $2');

export function splitSentences(text) {
  return String(text).match(/[^.!?]+[.!?]+["”’]?|[^.!?]+$/g)?.map((s) => s.trim()).filter(Boolean) || [];
}

/** Stable short key for a sentence (FNV-1a, 32 bit, hex). Same in Node and the browser. */
export function sentenceKey(sentence) {
  let h = 0x811c9dc5;
  const s = sentence.normalize('NFC');
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
  return h.toString(16).padStart(8, '0');
}

export function narrationScripts(eras) {
  const era1 = eras[0];
  const describe = (id) => era1?.exhibits.find((e) => e.id === id)?.description || '';
  const eraIntro = (era) => {
    let t = `Welcome, sir, to ${spoken(era.label)}: ${era.title}. ${era.id === era1?.id ? 'Chapter one, the instrument makers: the decade we learned to see the invisible. ' : ''}${era.summary}`;
    if (era.id === era1?.id) t += ' To your right lies the Comet Room. Up the stairs on your left, the Particle Room and the Listening Room. Take your time.';
    if (!era.verified) t += ' A word of caution, sir: everything in this gallery is an imagined scenario, not fact.';
    return t;
  };
  return {
    hub: 'Good evening, sir, and welcome to Museum 2046. Each door before you opens onto a decade of human achievement. Walk through any door that stands open; the others will open as you prove what you have learned.',
    preview: 'Good evening, sir. Shall we begin?',
    eras: Object.fromEntries(eras.map((e) => [e.id, eraIntro(e)])),
    chambers: {
      comet: 'The Comet Room. In 2004 the European Space Agency’s Rosetta began a ten-year journey. On 6 August 2014 it reached comet 67P, and on 12 November its lander, Philae, touched down at Agilkia, bounced, and came to rest at Abydos. Press the red button on the console to watch it happen.',
      particle: `The Particle Room, where we learned to see the smallest. ${describe('higgs')} Press the button on the control desk to collide the beams.`,
      listening: `The Listening Room, where we learned to hear spacetime. ${describe('ligo')} Press the button on the console, and listen.`,
      // era 4, The Crossing (SCENARIO): one line per story room, then the gates
      star: 'The Star Room, sir. In December 2022, lasers at the National Ignition Facility got more energy out of a fuel capsule than they put in. Here we imagine that spark grown into a power plant by 2038. Press the console to ignite it.',
      healing: 'The Healing Room. Medicine made for one person was a hope in the last wing. In this scenario, every new treatment is first tried on a digital twin of your body.',
      moon: 'Moon and Mars. In April 2026, four astronauts flew around the Moon. This room imagines the base that came after, and a message sent home from Mars.',
      vault: 'The Memory Vault. Who writes history, sir? Here, people and machines keep it together. Press the console, and the four chapters of our journey will light up.',
      crossing: 'The Crossing, sir. This is where my own journey began: I was sent back to 2026 through a gate like these. A scenario, of course. Only the quantum states of particles have ever been teleported, never matter. Step into gate A.',
      quantum: 'The Quantum Room. Two particles can share a single state, however far apart they are: measure one, and you know the answer of its twin. In 2022 the Nobel Prize in Physics honoured the experiments with entangled photons that proved it. In 2017 the quantum states of single photons were teleported from the ground to the Micius satellite, up to 1400 kilometres away. Press E on an orb to measure it.',
    },
  };
}

/** Every sentence the guide can say, keyed: { key: sentence }. */
export function allSentences(eras) {
  const s = narrationScripts(eras), out = {};
  const texts = [s.hub, s.preview, ...Object.values(s.eras), ...Object.values(s.chambers)];
  for (const t of texts) for (const line of splitSentences(t)) out[sentenceKey(line)] = line;
  return out;
}
