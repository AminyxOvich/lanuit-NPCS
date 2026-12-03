// Validates src/data/*.json so content edits can't break the game.  npm run check
import { readFile } from 'node:fs/promises';

const load = async (f) => JSON.parse(await readFile(new URL(`../src/data/${f}`, import.meta.url), 'utf8'));
const [eras, quizzes, factchecks, anomalies] = await Promise.all(['eras.json', 'quizzes.json', 'factchecks.json', 'anomalies.json'].map(load));
const errors = [];
const err = (m) => errors.push(m);
const ids = new Set();

const CATEGORIES = ['science', 'space', 'health', 'environment', 'technology', 'history', 'economy', 'cinema', 'music', 'gaming', 'sports'];
for (const era of eras) {
  for (const k of ['id', 'index', 'label', 'title', 'summary', 'theme', 'exhibits']) if (era[k] == null) err(`era ${era.id}: missing "${k}"`);
  for (const x of era.exhibits || []) {
    const where = `${era.id} / ${x.id}`;
    for (const k of ['id', 'year', 'title', 'short', 'description', 'category']) if (!x[k]) err(`${where}: missing "${k}"`);
    if (typeof x.historical !== 'boolean') err(`${where}: "historical" must be true or false`);
    if (x.historical && !/^https:\/\//.test(x.source || '')) err(`${where}: verified exhibits need an https source`);
    if (!CATEGORIES.includes(x.category)) err(`${where}: unknown category "${x.category}" (use ${CATEGORIES.join(', ')})`);
    if (ids.has(x.id)) err(`duplicate exhibit id "${x.id}"`);
    ids.add(x.id);
  }
  const qs = quizzes[era.id];
  if (!Array.isArray(qs) || qs.length < 3) err(`quizzes.json: era ${era.id} needs at least 3 questions`);
  for (const q of qs || []) if (!(q.answerIndex >= 0 && q.answerIndex < q.answers?.length)) err(`quiz "${q.question}": bad answerIndex`);
}
for (const a of anomalies) {
  if (!eras.some((e) => e.id === a.eraId)) err(`anomaly ${a.id}: unknown era ${a.eraId}`);
  if (!ids.has(a.replacesExhibit)) err(`anomaly ${a.id}: replacesExhibit "${a.replacesExhibit}" not found`);
}
for (const f of factchecks) if (!['True', 'False', 'Unverified'].includes(f.assessment)) err(`factcheck "${f.claim}": assessment must be True | False | Unverified`);

if (errors.length) { console.error(`✘ ${errors.length} problem(s):\n - ` + errors.join('\n - ')); process.exit(1); }
console.log(`✔ data OK: ${eras.length} eras, ${ids.size} exhibits, ${anomalies.length} anomalies, ${factchecks.length} fact-checks`);
