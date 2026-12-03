// OWNER: Person 3 (feat/content). Era-exit knowledge check.
//
// CONTRACT (do not change the signature without telling Person 5):
//   mountQuiz({ root, eraId, questions, onQuizResult, onClose }) -> { destroy() }
//   onQuizResult({ passed, score, total, eraId })   // progression.js decides what happens next
// The quiz NEVER touches gameStore directly.
//
// Behaviour:
// - Draws QUESTIONS_PER_ROUND questions from the era's pool (src/data/quizzes.json).
//   On a retry it prefers questions the player has not seen yet in this session.
// - Question order and answer order are shuffled every round.
// - Wrong answers point the player back to the exhibit that holds the answer.
// - Future eras show a SCENARIO banner: the quiz tests whether players can tell
//   imagined exhibits from verified history, not "predictions".
// - Keyboard: 1–4 picks an answer, Enter moves on.
import { RULES, getEra } from '../../core/config.js';

const QUESTIONS_PER_ROUND = 3;
const seenByEra = new Map(); // eraId -> Set(question text), in memory for this page session

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

function shuffle(list) {
  const a = list.slice();
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

// Pick a round: unseen questions first, then top up with seen ones.
function pickRound(eraId, pool) {
  const seen = seenByEra.get(eraId) || new Set();
  const fresh = shuffle(pool.filter((q) => !seen.has(q.question)));
  const old = shuffle(pool.filter((q) => seen.has(q.question)));
  const round = [...fresh, ...old].slice(0, Math.min(QUESTIONS_PER_ROUND, pool.length));
  round.forEach((q) => seen.add(q.question));
  if (seen.size >= pool.length) seen.clear(); // whole pool used: start a new cycle next time
  seenByEra.set(eraId, seen);
  // Shuffle answers and remap the correct index.
  return round.map((q) => {
    const order = shuffle(q.answers.map((_, n) => n));
    return { ...q, answers: order.map((n) => q.answers[n]), answerIndex: order.indexOf(q.answerIndex) };
  });
}

export function mountQuiz({ root, eraId, questions, onQuizResult, onClose }) {
  const era = getEra(eraId);
  const exhibitTitle = (id) => era?.exhibits.find((e) => e.id === id)?.title;
  const scenarioEra = era && era.exhibits.length > 0 && era.exhibits.every((e) => !e.historical);
  const qs = Array.isArray(questions) ? pickRound(eraId, questions.filter((q) => q?.answers?.length)) : [];
  const needed = Math.ceil(qs.length * RULES.QUIZ_PASS_RATIO);
  let i = 0, score = 0, answered = false, finished = false;
  const log = [];

  const banner = scenarioEra
    ? `<p class="quiz-banner warn">SCENARIO GALLERY · Nothing here has happened yet. These questions check that you can tell imagined exhibits from verified facts.</p>`
    : `<p class="quiz-banner ok">VERIFIED HISTORY · Every answer comes from a sourced exhibit in this gallery.</p>`;

  function progress() {
    return `<div class="quiz-progress" aria-hidden="true">${qs.map((_, n) => `<span class="${n < i ? (log[n]?.ok ? 'ok' : 'bad') : n === i ? 'now' : ''}"></span>`).join('')}</div>`;
  }

  function renderQuestion() {
    const q = qs[i];
    answered = false;
    root.innerHTML = `${banner}${progress()}
      <p class="muted">Question ${i + 1} of ${qs.length} · pass with ${needed} correct</p>
      <h3 class="quiz-q">${esc(q.question)}</h3>
      <div class="choices" role="group" aria-label="Answers">${q.answers.map((a, n) => `<button class="btn choice" data-n="${n}"><kbd>${n + 1}</kbd> ${esc(a)}</button>`).join('')}</div>
      <div class="feedback" aria-live="polite"></div>`;
    root.querySelectorAll('.choice').forEach((b) => b.addEventListener('click', () => answer(+b.dataset.n)));
    root.querySelector('.choice')?.focus();
  }

  function answer(n) {
    if (answered) return;
    answered = true;
    const q = qs[i], ok = n === q.answerIndex;
    if (ok) score++;
    log[i] = { ok, q };
    root.querySelectorAll('.choice').forEach((b) => {
      b.disabled = true;
      const m = +b.dataset.n;
      if (m === q.answerIndex) b.classList.add('right'); else if (m === n) b.classList.add('wrong');
    });
    const revisit = !ok && exhibitTitle(q.exhibitId) ? `<p class="muted">Revisit the exhibit “${esc(exhibitTitle(q.exhibitId))}” in this gallery.</p>` : '';
    const fb = root.querySelector('.feedback');
    fb.innerHTML = `<p class="quiz-verdict ${ok ? 'ok' : 'bad'}">${ok ? '✔ Correct.' : '✘ Not quite.'}</p>
      <p>${esc(q.explanation || '')}</p>${revisit}
      <button class="btn primary next">${i + 1 < qs.length ? 'Next question' : 'See result'}</button>`;
    const next = fb.querySelector('.next');
    next.addEventListener('click', () => { i++; i < qs.length ? renderQuestion() : finish(); });
    next.focus();
  }

  function finish() {
    finished = true;
    const passed = score >= needed;
    const review = log.map(({ ok, q }) => `<li class="${ok ? 'ok' : 'bad'}">${ok ? '✔' : '✘'} ${esc(q.question)}${ok ? '' : `<br><small>Answer: ${esc(q.answers[q.answerIndex])}</small>`}</li>`).join('');
    root.innerHTML = `${progress()}
      <h3 class="quiz-verdict ${passed ? 'ok' : 'bad'}">${passed ? 'Passed! The next era is unlocked.' : 'Not this time.'}</h3>
      <p>You scored <b>${score} / ${qs.length}</b> (${needed} needed).</p>
      <ul class="quiz-review">${review}</ul>
      ${passed ? '' : '<p class="muted">A retry draws a different set of questions when the era has more.</p>'}
      <button class="btn primary done">${passed ? 'Continue' : 'See my options'}</button>`;
    const done = root.querySelector('.done');
    done.addEventListener('click', report, { once: true });
    done.focus();
  }

  let reported = false;
  function report() {
    if (reported) return;
    reported = true;
    onClose?.();
    onQuizResult?.({ passed: score >= needed, score, total: qs.length, eraId });
  }

  function onKey(e) {
    if (!root.isConnected || finished) return;
    const k = Number(e.key);
    if (!answered && k >= 1 && k <= qs[i].answers.length) { e.preventDefault(); answer(k - 1); }
  }
  window.addEventListener('keydown', onKey);

  if (!qs.length) root.innerHTML = '<p>No questions for this era yet (src/data/quizzes.json).</p>';
  else renderQuestion();

  return { destroy() { window.removeEventListener('keydown', onKey); } };
}
