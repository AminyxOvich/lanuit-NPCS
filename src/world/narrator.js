// OWNER: Person 2 (world). Note for Person 5: a small self-contained subtitle widget (DOM) lives here.
// A calm museum guide voice with subtitles. Sentences are pre-recorded with Kokoro TTS (Apache-2.0,
// voice bm_george) in public/assets/audio/narration/ (see tools/narration/). A sentence without a
// recording falls back to the browser's speech engine. One sentence at a time with matching
// subtitles; the music ducks while the guide speaks.
import { splitSentences, sentenceKey } from './narration.js';

const CLIPS = `${import.meta.env.BASE_URL}assets/audio/narration/`;

const CSS = `
.m46-sub{position:fixed;left:50%;bottom:96px;transform:translateX(-50%);z-index:7;max-width:min(760px,86vw);padding:10px 18px;
  background:#0b0906d9;border:1px solid #c9a14a66;border-radius:10px;color:#efe5d0;font:italic 18px/1.45 Georgia,'Times New Roman',serif;
  text-align:center;letter-spacing:.01em;opacity:0;transition:opacity .35s;pointer-events:none;box-shadow:0 6px 30px #0008}
.m46-sub.on{opacity:1}
.m46-sub b{display:block;font:600 10px/1.6 system-ui,sans-serif;letter-spacing:.25em;color:#c9a14a;font-style:normal;text-transform:uppercase}
@media (max-width:640px){.m46-sub{bottom:170px;font-size:15px}}
`;

export function createNarrator({ onSpeaking } = {}) {
  if (!document.getElementById('m46-sub-css')) { const s = document.createElement('style'); s.id = 'm46-sub-css'; s.textContent = CSS; document.head.appendChild(s); }
  const el = document.createElement('div'); el.className = 'm46-sub'; el.setAttribute('aria-live', 'polite');
  document.body.appendChild(el);
  const synth = typeof window !== 'undefined' ? window.speechSynthesis : null;
  let voice = null, enabled = true, queue = [], speaking = false, hideTimer = null, token = 0, clip = null;
  let recorded = new Set();
  fetch(`${CLIPS}manifest.json`).then((r) => (r.ok ? r.json() : null)).then((m) => { if (m?.keys) recorded = new Set(m.keys); }).catch(() => {});
  try { enabled = localStorage.getItem('m2046-voice') !== 'off'; } catch { /* private mode */ }

  // Deep, calm, refined male voices first (British where possible). Natural voices sound best.
  const PREFER = [/ryan.*natural/i, /thomas.*natural/i, /christopher.*natural/i, /guy.*natural/i, /eric.*natural/i, /davis.*natural/i,
    /google uk english male/i, /george/i, /daniel/i, /arthur/i, /oliver/i, /ryan/i, /thomas/i, /david/i, /mark/i, /alex/i, /fred/i, /male/i];
  const FEMALE = /female|zira|hazel|susan|samantha|victoria|karen|moira|tessa|fiona|libby|sonia|jenny|aria|emma|sara|serena|kate|martha/i;
  let candidates = [], chosenName = null;
  try { chosenName = localStorage.getItem('m2046-voice-name'); } catch { /* ignore */ }
  function rank() {
    const vs = synth?.getVoices?.() || [];
    const en = vs.filter((v) => /^en(-|_|$)/i.test(v.lang));
    const score = (v) => { const i = PREFER.findIndex((re) => re.test(v.name)); return (i < 0 ? 100 : i) + (FEMALE.test(v.name) ? 200 : 0) + (/en-gb/i.test(v.lang) ? 0 : 0.5); };
    candidates = [...en].sort((a, b) => score(a) - score(b));
    voice = candidates.find((v) => v.name === chosenName) || candidates[0] || vs[0] || null;
  }
  // natural (neural) voices already sound deep; classic voices get pitched down a little more
  const tune = () => (/natural|online/i.test(voice?.name || '') ? { pitch: 0.82, rate: 0.86 } : { pitch: 0.58, rate: 0.84 });
  if (synth) { rank(); synth.onvoiceschanged = rank; }

  function show(text) {
    clearTimeout(hideTimer);
    el.innerHTML = `<b>Museum guide</b>${text.replace(/[<>&]/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;' }[c]))}`;
    el.classList.add('on');
  }
  function hideSoon(ms = 1200) { clearTimeout(hideTimer); hideTimer = setTimeout(() => el.classList.remove('on'), ms); }

  function next(my) {
    if (my !== token) return;
    const sentence = queue.shift();
    if (!sentence) { speaking = false; onSpeaking?.(false); hideSoon(); return; }
    show(sentence);
    if (!enabled) { setTimeout(() => next(my), Math.max(2200, sentence.length * 62)); return; }
    const key = sentenceKey(sentence);
    if (recorded.has(key)) {
      let done = false;
      const go = () => { if (done) return; done = true; setTimeout(() => next(my), 320); };
      clip = new Audio(`${CLIPS}${key}.mp3`); clip.volume = 0.9;
      clip.onended = go; clip.onerror = go;
      clip.play().catch(go);
      setTimeout(go, 6000 + sentence.length * 120);
      return;
    }
    if (!synth) { setTimeout(() => next(my), Math.max(2200, sentence.length * 62)); return; }
    const u = new SpeechSynthesisUtterance(sentence);
    if (voice) u.voice = voice;
    const t = tune(); u.lang = voice?.lang || 'en-GB'; u.pitch = t.pitch; u.rate = t.rate; u.volume = 0.8;
    let done = false;
    const go = () => { if (done) return; done = true; setTimeout(() => next(my), 380); };
    u.onend = go; u.onerror = go;
    setTimeout(go, 4000 + sentence.length * 110); // safety net if the engine never fires onend
    synth.speak(u);
  }

  return {
    /** Speak a paragraph (replaces whatever is being said). */
    say(text) {
      token++; queue = splitSentences(text);
      synth?.cancel(); clip?.pause();
      speaking = true; onSpeaking?.(true);
      setTimeout(() => next(token), 150);
    },
    stop() { token++; queue = []; synth?.cancel(); clip?.pause(); speaking = false; onSpeaking?.(false); hideSoon(0); },
    get speaking() { return speaking; },
    get enabled() { return enabled; },
    get voiceName() { return voice?.name || 'browser default'; },
    /** Try the next installed English voice (male voices first) and preview it. */
    nextVoice() {
      if (!candidates.length) rank();
      if (!candidates.length) return null;
      const i = (candidates.indexOf(voice) + 1) % candidates.length;
      voice = candidates[i]; chosenName = voice.name;
      try { localStorage.setItem('m2046-voice-name', chosenName); } catch { /* ignore */ }
      if (!enabled) { enabled = true; try { localStorage.setItem('m2046-voice', 'on'); } catch { /* ignore */ } }
      this.say('Good evening, sir. Shall we begin?');
      return voice.name;
    },
    toggle() {
      enabled = !enabled;
      try { localStorage.setItem('m2046-voice', enabled ? 'on' : 'off'); } catch { /* ignore */ }
      if (!enabled) { synth?.cancel(); clip?.pause(); }
      return enabled;
    },
  };
}
