// OWNER: Person 3 (feat/content). Challenge "Info ou intox ? Les maths et l'IA à l'épreuve".
//
// CONTRACT:
//   mountFactCheck({ root, claims, exhibits, onClose }) -> { destroy() }
//   assessClaim(text, { claims, exhibits }) -> { verdict, score, factors[], evidence[], uncertainty, ... }
// verdict ∈ 'supported' | 'misleading' | 'insufficient'
// Extra fields (additive, safe to ignore): basis, scenario, uncertaintyLevel, uncertaintyReasons[], matchedClaim.
//
// The method is a transparent weighted rubric (our own explainable score, NOT a
// validated probability). Never invent citations: evidence only comes from our JSON.
//
// Where the verdict comes from (the `basis` field), in priority order:
//   1. 'reference': the statement matches a claim our team reviewed by hand (factchecks.json).
//   2. 'scenario':  it talks about the future (year after today, or only matches SCENARIO exhibits).
//                   A future event can't be verified, so the verdict is always 'insufficient'.
//   3. 'contradiction': it matches a verified exhibit but gives a different year.
//   4. 'rubric':    otherwise the rubric score decides (>= 60 supported, >= 25 insufficient, else misleading).
// With basis 'reference' the rubric only grades how the statement is presented (source, date,
// wording), so it can disagree with the verdict. The UI says so explicitly.

const TRUSTED = ['nasa.gov', 'esa.int', 'cern', 'who.int', 'nature.com', 'science.org', 'fda.gov', 'nih.gov', 'europa.eu', '.gouv.fr', 'ligo', 'eventhorizontelescope.org', 'unesco.org'];
const ABSOLUTES = /\b(always|never|100 ?%|guaranteed|guarantee|confirmed to|certainly|everyone|nobody|proven that|definitely|toujours|jamais|garanti|certain)\b/i;
const WEIGHTS = { source: 0.3, corroboration: 0.3, date: 0.25, wording: 0.15 };
const MAP = { True: 'supported', False: 'misleading', Unverified: 'insufficient' };
const REFERENCE_MATCH = 0.5;
const EXHIBIT_MATCH = 0.3;
const STOP = new Set(['that', 'this', 'with', 'from', 'have', 'were', 'been', 'will', 'into', 'their', 'there', 'which', 'about', 'after', 'before', 'than', 'then', 'they', 'what', 'when', 'where', 'made', 'make', 'dans', 'pour', 'avec', 'sont', 'était', 'premier', 'première']);

const fold = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
const words = (s) => new Set((fold(s).match(/[a-z][a-z0-9-]{3,}/g) || []).filter((w) => !STOP.has(w)));
const yearsIn = (s) => new Set((String(s || '').match(/\b(19|20)\d{2}\b/g) || []).map(Number));

function overlap(a, b) {
  const A = words(a), B = words(b);
  let n = 0; A.forEach((w) => B.has(w) && n++);
  return n / Math.max(3, Math.min(A.size, B.size));
}

const hasConflict = (textYears, refYears) => textYears.size > 0 && refYears.size > 0 && ![...textYears].some((y) => refYears.has(y));

export function assessClaim(text, { claims = [], exhibits = [] } = {}) {
  const factors = [], evidence = [], reasons = [];
  const now = new Date().getFullYear();
  const tYears = yearsIn(text);
  const future = [...tYears].some((y) => y > now);

  // A reviewed claim only applies if the words match, the years don't disagree, and any
  // `matchTerms` it lists (the detail that makes it true or false) appear in the statement.
  const folded = fold(text);
  const applies = (c) => !hasConflict(tYears, yearsIn(c.claim)) && (!c.matchTerms?.length || c.matchTerms.some((t) => folded.includes(fold(t))));
  const best = claims.filter(applies).map((c) => ({ c, s: overlap(text, c.claim) })).sort((a, b) => b.s - a.s)[0];
  const known = best && best.s >= REFERENCE_MATCH ? best.c : null;
  const related = exhibits
    .map((e) => ({ e, s: overlap(text, `${e.title} ${e.short} ${e.description}`) }))
    .filter((x) => x.s >= EXHIBIT_MATCH).sort((a, b) => b.s - a.s).slice(0, 2);
  const histRelated = related.filter(({ e }) => e.historical);
  const scenarioOnly = related.length > 0 && histRelated.length === 0;
  // Compare dates with the single best verified match (the reviewed claim's exhibit if there is one),
  // not with every loosely related exhibit.
  const primary = histRelated.find(({ e }) => known?.exhibitId && e.id === known.exhibitId) || histRelated[0];
  const conflictWith = primary && hasConflict(tYears, new Set([...yearsIn(primary.e.year), ...yearsIn(primary.e.description)])) ? primary : null;

  // 1. Source quality
  const urls = text.match(/https?:\/\/\S+/g) || [];
  const trusted = urls.some((u) => TRUSTED.some((t) => fold(u).includes(t)));
  factors.push({ name: 'Source quality', weight: WEIGHTS.source, value: trusted ? 1 : urls.length ? 0.4 : 0.1,
    why: trusted ? 'Cites a recognised scientific institution.' : urls.length ? 'Cites a source we do not recognise.' : 'No source given in the statement.' });

  // 2. Corroboration by the museum archive (verified exhibits only)
  const corrob = conflictWith ? 0 : histRelated.length ? 1 : known ? 0.5 : 0;
  factors.push({ name: 'Archive corroboration', weight: WEIGHTS.corroboration, value: corrob,
    why: conflictWith ? `Matches “${conflictWith.e.title}” but the details disagree with it.`
      : histRelated.length ? `Consistent with the verified exhibit “${histRelated[0].e.title}”.`
      : scenarioOnly ? 'Only matches SCENARIO exhibits, which are imagined, not evidence.'
      : known ? 'Matches a reviewed claim, but no verified exhibit.' : 'Nothing in our archive confirms it.' });

  // 3. Date and context
  const dateVal = future ? 0 : conflictWith ? 0 : tYears.size ? 1 : 0.5;
  factors.push({ name: 'Date and context', weight: WEIGHTS.date, value: dateVal,
    why: future ? 'Describes the future as if it were settled fact.'
      : conflictWith ? `Gives ${[...tYears].join(', ')}, but our source says ${conflictWith.e.year}.`
      : tYears.size ? 'Gives a precise date that fits the record.' : 'No date given, so it is harder to check.' });

  // 4. Wording
  const absolute = ABSOLUTES.test(text);
  factors.push({ name: 'Careful wording', weight: WEIGHTS.wording, value: absolute ? 0.2 : 1,
    why: absolute ? 'Uses absolute wording (“guaranteed”, “always”…), a common sign of overstatement.' : 'No overstatement detected.' });

  const score = Math.round(factors.reduce((s, f) => s + f.weight * f.value, 0) * 100);

  // Verdict
  let verdict, basis;
  if (known) { verdict = MAP[known.assessment] || 'insufficient'; basis = 'reference'; }
  else if (future || scenarioOnly) { verdict = 'insufficient'; basis = 'scenario'; }
  else if (conflictWith) { verdict = 'misleading'; basis = 'contradiction'; }
  // Rubric alone: an empty archive is not proof of falsehood, so only a very weak presentation
  // (no source, no corroboration, overstated wording) is called misleading.
  else { verdict = score >= 60 ? 'supported' : score >= 25 ? 'insufficient' : 'misleading'; basis = 'rubric'; }
  const scenario = basis === 'scenario' || (basis === 'reference' && known.assessment === 'Unverified' && (future || [...yearsIn(known.claim)].some((y) => y > now)));

  // Evidence: only from our JSON, never generated.
  if (known) evidence.push({ text: known.evidence, source: known.source, kind: 'reviewed' });
  related.forEach(({ e }) => {
    if (known?.exhibitId === e.id) return; // already covered by the reviewed claim
    evidence.push({ text: `${e.title} (${e.year}): ${e.short}.${e.historical ? '' : ' This exhibit is a SCENARIO, not evidence.'}`, source: e.source, kind: e.historical ? 'exhibit' : 'scenario' });
  });

  // Uncertainty
  let level;
  if (known && known.assessment !== 'Unverified') { level = 'low'; reasons.push('Matches a claim our team checked against its source.'); }
  else if (scenario) { level = 'high'; reasons.push('It is about the future: no evidence can confirm it yet, only plans and forecasts.'); }
  else if (conflictWith || histRelated.length) { level = 'medium'; reasons.push('Partial match with a verified exhibit: our matching compares words, it does not understand meaning.'); }
  else { level = 'high'; reasons.push('Our archive is small (12 exhibits): absence of evidence here is not proof that it is false.'); }
  if (known?.assessment === 'Unverified' && !scenario) reasons.push('The reviewed reference itself is unverified.');
  if (!urls.length) reasons.push('The statement gives no source of its own.');
  if (absolute) reasons.push('Absolute wording makes a claim easy to break with a single counter-example.');
  const uncertainty = `${level[0].toUpperCase()}${level.slice(1)}: ${reasons[0]}`;

  return { verdict, score, factors, evidence, uncertainty, uncertaintyLevel: level, uncertaintyReasons: reasons, basis, scenario, matchedClaim: known?.claim || null };
}

const LABEL = {
  supported: ['✔ INFO · Supported by available evidence', 'ok'],
  misleading: ['✘ INTOX · Misleading or contradicted', 'bad'],
  insufficient: ['? À VÉRIFIER · Insufficient evidence', 'warn'],
};
const BASIS = {
  reference: 'Verdict from a <b>reviewed reference claim</b> that our team checked against its source. The rubric below only grades how your statement is presented (source, date, wording), so its score can disagree with the verdict.',
  scenario: 'Verdict set by the <b>future rule</b>: a statement about events that have not happened yet cannot be verified, however likely it sounds. Treat it as a SCENARIO.',
  contradiction: 'Verdict from a <b>contradiction</b>: the statement matches a verified exhibit but its details (here the date) disagree with the source.',
  rubric: 'No reviewed reference matched, so the <b>rubric score</b> decides: 60+ supported, 25–59 insufficient, under 25 misleading. Not finding something in our small archive is never treated as proof that it is false.',
};

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const host = (u) => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return 'source'; } };

export function mountFactCheck({ root, claims = [], exhibits = [] }) {
  root.innerHTML = `
    <p class="muted">Paste a statement. We score it with a transparent rubric, show the evidence from our sourced archive, and say what remains uncertain.</p>
    <label class="fc-label" for="fc-claim">Statement to check</label>
    <textarea id="fc-claim" rows="3" class="claim" maxlength="600" placeholder="e.g. The James Webb Space Telescope launched in 2022."></textarea>
    <p class="muted fc-examples-title">Or try an example:</p>
    <div class="fc-examples">${claims.map((c, i) => `<button class="btn ghost sample" data-i="${i}" title="${esc(c.claim)}">${esc(c.claim.length > 48 ? c.claim.slice(0, 46) + '…' : c.claim)}</button>`).join('')}</div>
    <div class="row"><button class="btn primary analyse">Analyse</button></div>
    <div class="fc-result" aria-live="polite"></div>
    <details class="fc-method"><summary>How does this work?</summary>
      <p>Four factors, each scored 0–100 and weighted: source quality (${WEIGHTS.source * 100}%), archive corroboration (${WEIGHTS.corroboration * 100}%), date and context (${WEIGHTS.date * 100}%), careful wording (${WEIGHTS.wording * 100}%).
      The total is an explainable score, <b>not a probability</b> that the claim is true. Matching compares key words, so a rephrased claim can be missed.
      Every piece of evidence is a real, linked source from the museum archive; nothing is generated. Statements about years after ${new Date().getFullYear()} are always treated as scenarios.</p>
    </details>`;
  const $ = (s) => root.querySelector(s);
  const input = $('.claim');

  root.querySelectorAll('.sample').forEach((b) => b.addEventListener('click', () => { input.value = claims[+b.dataset.i].claim; analyse(); }));
  $('.analyse').addEventListener('click', analyse);
  input.addEventListener('keydown', (e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); analyse(); } });

  function analyse() {
    const text = input.value.trim();
    const out = $('.fc-result');
    if (!text) { out.innerHTML = '<p class="muted">Type or pick a statement first.</p>'; return; }
    const r = assessClaim(text, { claims, exhibits });
    const [label, cls] = LABEL[r.verdict];
    out.innerHTML = `
      <h3 class="verdict ${cls}">${label}</h3>
      ${r.scenario ? '<p class="tags"><span class="tag warn">SCENARIO · about the future, cannot be verified yet</span></p>' : ''}
      <p class="fc-basis">${BASIS[r.basis]}</p>
      ${r.matchedClaim ? `<p class="muted">Matched reference: “${esc(r.matchedClaim)}”</p>` : ''}
      <div class="fc-scores">
        <div><small>Rubric score</small><b>${r.score}/100</b></div>
        <div class="unc-${r.uncertaintyLevel}"><small>Uncertainty</small><b>${r.uncertaintyLevel.toUpperCase()}</b></div>
      </div>
      <table class="rubric"><thead><tr><th>Factor</th><th>Weight</th><th>Score</th><th>Why</th></tr></thead><tbody>
      ${r.factors.map((f) => `<tr><td>${esc(f.name)}</td><td>${Math.round(f.weight * 100)}%</td><td><span class="fc-bar"><i style="width:${Math.round(f.value * 100)}%"></i></span>${Math.round(f.value * 100)}</td><td>${esc(f.why)}</td></tr>`).join('')}
      </tbody></table>
      <h4>Evidence</h4>
      ${r.evidence.length ? '<ul class="evidence"></ul>' : '<p class="muted">No matching evidence in the archive.</p>'}
      <h4>What remains uncertain</h4>
      <ul class="fc-uncertain">${r.uncertaintyReasons.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>`;
    const ul = out.querySelector('.evidence');
    r.evidence.forEach((e) => { // built with DOM APIs: evidence text is data
      const li = document.createElement('li');
      if (e.kind) li.className = `ev-${e.kind}`;
      li.textContent = e.text + ' ';
      if (e.source) { const a = document.createElement('a'); a.href = e.source; a.target = '_blank'; a.rel = 'noopener noreferrer'; a.textContent = `[${host(e.source)}]`; li.append(a); }
      ul?.append(li);
    });
  }

  input.focus();
  return { destroy() {} };
}
