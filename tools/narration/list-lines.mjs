// Prints every guide sentence as JSON { key: sentence } (input for generate.py).
// Usage: node tools/narration/list-lines.mjs > lines.json
import { readFileSync } from 'node:fs';
import { allSentences } from '../../src/world/narration.js';
const eras = JSON.parse(readFileSync(new URL('../../src/data/eras.json', import.meta.url), 'utf8'));
process.stdout.write(JSON.stringify(allSentences(eras), null, 2));
