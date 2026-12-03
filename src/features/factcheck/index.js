// OWNER: Person 3 (feat/content). Challenge "Info ou intox ? Les maths et l'IA à l'épreuve".
//
// CONTRACT:
//   mountFactCheck({ root, claims, exhibits, onClose }) -> { destroy() }
//   assessClaim(text, { claims, exhibits }) -> { verdict, score, factors[], evidence[], uncertainty }
// verdict ∈ 'supported' | 'misleading' | 'insufficient'
//
// The method is a transparent weighted rubric (our own explainable score, NOT a
// validated probability). Never invent citations: evidence only comes from our JSON.
// TODO(Person 3): better matching, more reference claims, optional AI explanation (sources must stay real).

const TRUSTED = ['nasa.gov', 'esa.int', 'cern', 'who.int', 'nature.com', 'science.org', 'fda.gov', 'nih.gov', 'europa.eu', '.gouv.fr', 'ligo', 'eventhorizontelescope.org'];
const ABSOLUTES = /\b(always|never|100%|guaranteed|confirmed to|everyone|proven that|toujours|jamais)\b/i;
const WEIGHTS = { source: 0.4, corroboration: 0.3, date: 0.2, consistency: 0.1 };
const MAP = { True: 'supported', False: 'misleading', Unverified: 'insufficient' };
const words = (s) => new Set(s.toLowerCase().match(/[a-zà-ü0-9]{4,}/g) || []);

function overlap(a, b) {
  const A = words(a), B = words(b);
  let n = 0; A.forEach((w) => B.has(w) && n++);
  return n / Math.max(3, Math.min(A.size, B.size));
}

export function assessClaim(text, { claims = [], exhibits = [] } = {}) {
  const factors = [], evidence = [];
  const known = claims.map((c) => ({ c, s: overlap(text, c.claim) })).sort((a, b) => b.s - a.s)[0];
  const related = exhibits.map((e) => ({ e, s: overlap(text, `${e.title} ${e.description}`) })).filter((x) => x.s > 0.25).sort((a, b) => b.s - a.s).slice(0, 2);

  const urls = text.match(/https?:\/\/\S+/g) || [];
  const trusted = urls.some((u) => TRUSTED.some((t) => u.includes(t)));
  factors.push({ name: 'Source quality', weight: WEIGHTS.source, value: trusted ? 1 : urls.length ? 0.4 : 0.1, why: trusted ? 'Cites a recognised institution.' : urls.length ? 'Cites a source we do not recognise.' : 'No source given.' });

  const corroborated = (known && known.s >= 0.5) || related.length > 0;
  factors.push({ name: 'Independent corroboration', weight: WEIGHTS.corroboration, value: corroborated ? 1 : 0, why: corroborated ? 'Matches records in the museum archive.' : 'Nothing in our archive confirms it.' });

  const years = (text.match(/\b(19|20)\d{2}\b/g) || []).map(Number);
  const future = years.some((y) => y > new Date().getFullYear());
  factors.push({ name: 'Date and context', weight: WEIGHTS.date, value: future ? 0 : years.length ? 1 : 0.5, why: future ? 'Talks about the future as if it were fact.' : years.length ? 'Gives a precise date.' : 'No date given.' });

  const absolute = ABSOLUTES.test(text);
  factors.push({ name: 'Internal consistency', weight: WEIGHTS.consistency, value: absolute ? 0.2 : 1, why: absolute ? 'Uses absolute wording, a common sign of overstatement.' : 'No overstatement detected.' });

  const score = Math.round(factors.reduce((s, f) => s + f.weight * f.value, 0) * 100);
  let verdict;
  if (known && known.s >= 0.5) { verdict = MAP[known.c.assessment] || 'insufficient'; evidence.push({ text: known.c.evidence, source: known.c.source }); }
  else if (future) verdict = 'insufficient';
  else verdict = score >= 60 ? 'supported' : score >= 35 ? 'insufficient' : 'misleading';
  related.forEach(({ e }) => evidence.push({ text: `${e.title} (${e.year}): ${e.short}`, source: e.source }));

  const uncertainty = known && known.s >= 0.5 ? 'Low: matches a reviewed claim.' : corroborated ? 'Medium: partial match with our archive.' : 'High: our archive is small; absence of evidence is not proof.';
  return { verdict, score, factors, evidence, uncertainty };
}

const LABEL = { supported: ['✔ Supported by available evidence', 'ok'], misleading: ['✘ Misleading or contradicted', 'bad'], insufficient: ['? Insufficient evidence', 'warn'] };

export function mountFactCheck({ root, claims, exhibits }) {
  root.innerHTML = `
    <p class="muted">Paste a statement. We score it with a transparent rubric and show what remains uncertain.</p>
    <textarea rows="3" class="claim" placeholder="e.g. The James Webb Space Telescope launched in 2022."></textarea>
    <div class="row">${claims.map((c, i) => `<button class="btn ghost sample" data-i="${i}">Example ${i + 1}</button>`).join('')}
      <button class="btn primary analyse">Analyse</button></div>
    <div class="fc-result" aria-live="polite"></div>`;
  const $ = (s) => root.querySelector(s);
  root.querySelectorAll('.sample').forEach((b) => b.addEventListener('click', () => { $('.claim').value = claims[+b.dataset.i].claim; }));
  $('.analyse').addEventListener('click', () => {
    const text = $('.claim').value.trim();
    if (!text) return;
    const r = assessClaim(text, { claims, exhibits });
    const [label, cls] = LABEL[r.verdict];
    const out = $('.fc-result');
    out.innerHTML = `<h3 class="verdict ${cls}">${label}</h3><p>Rubric score: <b>${r.score}/100</b> · Uncertainty: ${r.uncertainty}</p>
      <table class="rubric"><tr><th>Factor</th><th>Weight</th><th>Score</th><th>Why</th></tr>
      ${r.factors.map((f) => `<tr><td>${f.name}</td><td>${f.weight * 100}%</td><td>${Math.round(f.value * 100)}</td><td>${f.why}</td></tr>`).join('')}</table>
      ${r.evidence.length ? `<h4>Evidence</h4><ul class="evidence"></ul>` : '<p class="muted">No supporting evidence in the archive.</p>'}`;
    const ul = out.querySelector('.evidence');
    r.evidence.forEach((e) => { // built with DOM APIs: evidence text is data
      const li = document.createElement('li'); li.textContent = e.text + ' ';
      if (e.source) { const a = document.createElement('a'); a.href = e.source; a.target = '_blank'; a.rel = 'noopener noreferrer'; a.textContent = '[source]'; li.append(a); }
      ul?.append(li);
    });
  });
  $('.claim').focus();
  return { destroy() {} };
}
