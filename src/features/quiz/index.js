// OWNER: Person 3 (feat/content). Era-exit knowledge check.
//
// CONTRACT (do not change the signature without telling Person 5):
//   mountQuiz({ root, eraId, questions, onQuizResult, onClose }) -> { destroy() }
//   onQuizResult({ passed, score, total, eraId })   // progression.js decides what happens next
// The quiz NEVER touches gameStore directly.
//
// Current state: working minimal version. TODO(Person 3): shuffle, pick a fresh set on retry, mascot hint button, styling.
import { RULES } from '../../core/config.js';

export function mountQuiz({ root, eraId, questions, onQuizResult, onClose }) {
  let i = 0, score = 0;
  const qs = questions.slice(0, 3);

  function renderQuestion() {
    const q = qs[i];
    root.innerHTML = `<p class="muted">Question ${i + 1} of ${qs.length}</p><h3>${q.question}</h3>
      <div class="choices">${q.answers.map((a, n) => `<button class="btn choice" data-n="${n}">${a}</button>`).join('')}</div>
      <p class="feedback" aria-live="polite"></p>`;
    root.querySelectorAll('.choice').forEach((b) => b.addEventListener('click', () => answer(+b.dataset.n)));
    root.querySelector('.choice').focus();
  }

  function answer(n) {
    const q = qs[i], ok = n === q.answerIndex;
    if (ok) score++;
    root.querySelectorAll('.choice').forEach((b) => { b.disabled = true; if (+b.dataset.n === q.answerIndex) b.classList.add('right'); else if (+b.dataset.n === n) b.classList.add('wrong'); });
    root.querySelector('.feedback').innerHTML = `${ok ? '✔ Correct.' : '✘ Not quite.'} ${q.explanation || ''} <button class="btn primary next">${i + 1 < qs.length ? 'Next' : 'See result'}</button>`;
    const next = root.querySelector('.next'); next.focus();
    next.addEventListener('click', () => { i++; i < qs.length ? renderQuestion() : finish(); });
  }

  function finish() {
    const passed = score / qs.length >= RULES.QUIZ_PASS_RATIO;
    root.innerHTML = `<h3>${passed ? 'Passed!' : 'Not this time.'}</h3><p>You scored ${score} / ${qs.length}.</p>
      <button class="btn primary done">${passed ? 'Continue' : 'See my options'}</button>`;
    root.querySelector('.done').addEventListener('click', () => { onClose?.(); onQuizResult({ passed, score, total: qs.length, eraId }); });
    root.querySelector('.done').focus();
  }

  if (!qs.length) root.innerHTML = '<p>No questions for this era yet (src/data/quizzes.json).</p>';
  else renderQuestion();
  return { destroy() {} };
}
